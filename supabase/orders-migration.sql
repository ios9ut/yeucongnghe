-- DigitalStore v1.4 — Thanh toán đơn hàng tự động bằng chuyển khoản QR (không còn ví)
-- Cài mới:  chạy schema.sql -> file này -> seed-products.sql.
-- Nâng cấp từ bản có ví: chạy lại file này, rồi (tùy chọn) chạy remove-wallet.sql để xóa dữ liệu ví.
-- An toàn khi chạy lại nhiều lần, không xóa dữ liệu.

-- 0) Nhật ký webhook ngân hàng (chống xử lý trùng + dò lỗi)
create table if not exists public.bank_webhook_events (
  id bigint generated always as identity primary key,
  provider text not null default 'sepay',
  provider_event_id text not null,
  processing_status text not null default 'received'
    check (processing_status in ('received','credited','duplicate','unmatched','amount_mismatch','ignored','already_processed')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  unique(provider, provider_event_id)
);
alter table public.bank_webhook_events enable row level security;
revoke all on public.bank_webhook_events from anon, authenticated;

-- Khách không được tự sửa hồ sơ qua Data API (tránh tự đổi role).
drop policy if exists "profile update own" on public.profiles;

-- 1) Cột mới cho đơn hàng
alter table public.orders add column if not exists payment_code text;
alter table public.orders add column if not exists paid_at timestamptz;
create unique index if not exists orders_payment_code_key on public.orders(payment_code);

-- 2) Bucket riêng tư chứa file sản phẩm (không có policy nào => chỉ server/dashboard truy cập được)
insert into storage.buckets (id, name, public)
values ('products', 'products', false)
on conflict (id) do nothing;

-- 3) Tạo đơn: server tự tính giá, sinh mã chuyển khoản; đơn 0đ được đánh dấu đã thanh toán ngay.
create or replace function public.create_order(
  p_items jsonb,
  p_customer_name text,
  p_customer_email text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id uuid;
  v_total integer := 0;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_code text;
begin
  if auth.uid() is null then
    raise exception 'Bạn cần đăng nhập để đặt hàng.';
  end if;
  if p_customer_name is null or length(trim(p_customer_name)) = 0
     or p_customer_email is null or length(trim(p_customer_email)) = 0 then
    raise exception 'Thiếu thông tin khách hàng.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Giỏ hàng trống.';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := greatest(1, least(20, coalesce((v_item->>'quantity')::integer, 1)));
    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid and is_active = true;
    if not found then raise exception 'Sản phẩm không tồn tại hoặc đã ngừng bán.'; end if;
    v_total := v_total + (v_product.price_vnd * v_qty);
  end loop;

  -- Mã chuyển khoản: DS + 10 ký tự hex (khớp cách nhận diện của webhook)
  v_code := 'DS' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  insert into public.orders(user_id, customer_name, customer_email, total_vnd,
                            payment_code, status, paid_at, payment_provider)
  values (auth.uid(), trim(p_customer_name), trim(p_customer_email), v_total,
          v_code,
          case when v_total = 0 then 'paid' else 'pending' end,
          case when v_total = 0 then now() else null end,
          case when v_total = 0 then 'free' else null end)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := greatest(1, least(20, coalesce((v_item->>'quantity')::integer, 1)));
    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid and is_active = true;
    insert into public.order_items(order_id, product_id, product_name, unit_price_vnd, quantity)
    values (v_order_id, v_product.id, v_product.name, v_product.price_vnd, v_qty);
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.create_order(jsonb,text,text) from public, anon;
grant execute on function public.create_order(jsonb,text,text) to authenticated;

-- 4) (đã bỏ) trả bằng ví
drop function if exists public.pay_order_with_wallet(uuid);

-- 5) Xử lý webhook SePay: khớp mã DSxxxxxxxxxx với đơn hàng, đủ số tiền thì đánh dấu đã thanh toán.
--    Chỉ gọi được bằng service_role từ /api/sepay/webhook.
create or replace function public.process_sepay_payment(
  p_event_id text,
  p_transfer_type text,
  p_transfer_amount bigint,
  p_content text,
  p_reference_code text,
  p_payload jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_rows integer := 0;
  v_match text[];
  v_code text;
  v_order public.orders%rowtype;
begin
  if coalesce(trim(p_event_id), '') = '' then
    raise exception 'Missing provider event id';
  end if;

  -- Chống xử lý trùng: mỗi id giao dịch của SePay chỉ được xử lý một lần.
  insert into public.bank_webhook_events(provider, provider_event_id, payload)
  values ('sepay', p_event_id, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, provider_event_id) do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return jsonb_build_object('success', true, 'duplicate', true);
  end if;

  if upper(coalesce(p_transfer_type, '')) <> 'IN' then
    update public.bank_webhook_events set processing_status = 'ignored', processed_at = now()
    where provider = 'sepay' and provider_event_id = p_event_id;
    return jsonb_build_object('success', true, 'ignored', true);
  end if;

  v_match := regexp_match(
    upper(coalesce(p_content, '')),
    '(^|[^A-Z0-9])(DS[0-9A-F]{10})([^A-Z0-9]|$)'
  );
  if v_match is null then
    update public.bank_webhook_events set processing_status = 'unmatched', processed_at = now()
    where provider = 'sepay' and provider_event_id = p_event_id;
    return jsonb_build_object('success', true, 'matched', false);
  end if;
  v_code := v_match[2];

  -- Thanh toán đơn hàng
  select * into v_order from public.orders where payment_code = v_code for update;
  if found then
    if v_order.status <> 'pending' then
      update public.bank_webhook_events set processing_status = 'already_processed', processed_at = now()
      where provider = 'sepay' and provider_event_id = p_event_id;
      return jsonb_build_object('success', true, 'already_processed', true);
    end if;
    if p_transfer_amount is null or p_transfer_amount <> v_order.total_vnd then
      update public.bank_webhook_events set processing_status = 'amount_mismatch', processed_at = now()
      where provider = 'sepay' and provider_event_id = p_event_id;
      return jsonb_build_object('success', true, 'amount_mismatch', true);
    end if;

    update public.orders
    set status = 'paid', paid_at = now(), payment_provider = 'sepay',
        payment_reference = coalesce(nullif(p_reference_code, ''), p_event_id)
    where id = v_order.id;

    update public.bank_webhook_events set processing_status = 'credited', processed_at = now()
    where provider = 'sepay' and provider_event_id = p_event_id;
    return jsonb_build_object('success', true, 'credited', true, 'type', 'order');
  end if;

  update public.bank_webhook_events set processing_status = 'unmatched', processed_at = now()
  where provider = 'sepay' and provider_event_id = p_event_id;
  return jsonb_build_object('success', true, 'matched', false);
end;
$$;

revoke all on function public.process_sepay_payment(text,text,bigint,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.process_sepay_payment(text,text,bigint,text,text,jsonb) to service_role;

-- Hàm nhận tiền kiểu cũ (nạp ví) không còn dùng.
drop function if exists public.process_sepay_deposit(text,text,bigint,text,text,jsonb);
