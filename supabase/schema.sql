-- DigitalStore schema v1.1 (Supabase / PostgreSQL)
-- Run the whole file in Supabase SQL Editor.
-- SECURITY: never expose service_role key in browser code.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  description text not null default '',
  category text not null check (category in ('code','ai','design','learn')),
  price_vnd integer not null default 0 check (price_vnd >= 0),
  old_price_vnd integer check (old_price_vnd is null or old_price_vnd >= 0),
  badge text,
  is_active boolean not null default true,
  file_path text, -- path inside PRIVATE Storage bucket; never a public URL
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  customer_name text not null,
  customer_email text not null,
  total_vnd integer not null check (total_vnd >= 0),
  status text not null default 'pending'
    check (status in ('pending','paid','cancelled','refunded')),
  payment_provider text,
  payment_reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id),
  product_name text not null,
  unit_price_vnd integer not null check (unit_price_vnd >= 0),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);

create index if not exists products_active_idx on public.products(is_active);
create index if not exists orders_user_idx on public.orders(user_id);
create index if not exists order_items_order_idx on public.order_items(order_id);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Automatically create a customer profile after sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "profile read own or admin" on public.profiles;
create policy "profile read own or admin" on public.profiles
for select to authenticated using (id = auth.uid() or public.is_admin());

drop policy if exists "profile update own" on public.profiles;
create policy "profile update own" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid() and role = 'customer');

drop policy if exists "active products public read" on public.products;
create policy "active products public read" on public.products
for select to anon, authenticated using (is_active = true or public.is_admin());

drop policy if exists "admin insert products" on public.products;
create policy "admin insert products" on public.products
for insert to authenticated with check (public.is_admin());

drop policy if exists "admin update products" on public.products;
create policy "admin update products" on public.products
for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admin delete products" on public.products;
create policy "admin delete products" on public.products
for delete to authenticated using (public.is_admin());

drop policy if exists "customer read own orders or admin" on public.orders;
create policy "customer read own orders or admin" on public.orders
for select to authenticated using (user_id = auth.uid() or public.is_admin());

drop policy if exists "customer read own order items or admin" on public.order_items;
create policy "customer read own order items or admin" on public.order_items
for select to authenticated using (
  exists (select 1 from public.orders o
          where o.id = order_id and (o.user_id = auth.uid() or public.is_admin()))
);

-- Customers cannot directly insert/update orders or mark themselves as paid.
-- Create orders only through the RPC below; payment confirmation must be server-side/webhook-side.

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

  insert into public.orders(user_id, customer_name, customer_email, total_vnd)
  values(auth.uid(), trim(p_customer_name), trim(p_customer_email), v_total)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := greatest(1, least(20, coalesce((v_item->>'quantity')::integer, 1)));
    select * into v_product from public.products
      where id = (v_item->>'product_id')::uuid and is_active = true;
    insert into public.order_items(order_id, product_id, product_name, unit_price_vnd, quantity)
    values(v_order_id, v_product.id, v_product.name, v_product.price_vnd, v_qty);
  end loop;
  return v_order_id;
end;
$$;

revoke all on function public.create_order(jsonb,text,text) from public;
grant execute on function public.create_order(jsonb,text,text) to authenticated;

-- After creating your own account, promote it to admin manually in SQL Editor:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'YOUR_LOGIN_EMAIL');
