-- DigitalStore v1.4 — XÓA HẲN dữ liệu ví (chỉ cần nếu trước đó bạn đã dùng bản có ví).
-- Chạy SAU orders-migration.sql. Cài mới thì KHÔNG cần file này.
-- Không xóa đơn hàng, sản phẩm hay lịch sử mua hàng.

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema='public' and table_name='profiles' and column_name='wallet_balance') then
    if exists (select 1 from public.profiles where wallet_balance > 0) then
      raise exception 'Còn khách có số dư ví > 0. Hãy hoàn tiền cho họ trước, rồi mới chạy file này. Xem: select id, wallet_balance from public.profiles where wallet_balance > 0;';
    end if;
  end if;
end $$;

drop table if exists public.wallet_transactions;
drop table if exists public.deposits;
alter table public.profiles drop column if exists wallet_balance;
