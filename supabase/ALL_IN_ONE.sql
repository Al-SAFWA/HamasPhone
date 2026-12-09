-- HamasPhone: fresh isolated Supabase project only. Contains demo products; review before launch.

-- ===== supabase/schema.sql =====
-- Restore store - Supabase schema, row level security and media bucket.
-- Run this once in the Supabase SQL editor (Project > SQL Editor > New query).
-- The dashboard/static app uses the publishable/anon key only. NEVER put the
-- service_role key in client code, config.js, or this repository.
--
-- Production security model:
--   * Staff access is granted by is_staff()/is_owner() via JWT app_metadata.role.
--   * Store/order totals should be validated server-side by the create-order
--     Edge Function (supabase/functions/create-order). Direct anon order insert
--     remains available for compatibility, but treat client-calculated totals as
--     untrusted until server validation is deployed.
--   * Public abandoned-cart writes are insert-only; do not allow anon updates.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helper functions for role checks
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean language sql stable as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') in ('owner', 'manager'),
    false
  );
$$;

create or replace function public.is_owner()
returns boolean language sql stable as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'owner',
    false
  );
$$;

create or replace function public.restore_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables (order matters: customers/staff before tables referencing them)
-- ---------------------------------------------------------------------------
create table if not exists public.restore_staff (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique not null references auth.users(id) on delete cascade,
  username text unique not null,
  email text not null,
  name jsonb not null default '{}'::jsonb, -- {ar: "", fr: ""}
  role text not null default 'manager' check (role in ('owner', 'manager')),
  whatsapp text,
  avatar text,
  active boolean not null default true,
  must_change_password boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_staff_auth_idx on public.restore_staff (auth_id);
create index if not exists restore_staff_username_idx on public.restore_staff (username);

-- Customers are for profile/wishlist/address metadata linked to Supabase Auth.
-- Do NOT store customer passwords here; use Supabase Auth.
create table if not exists public.restore_customers (
  id uuid primary key default gen_random_uuid(),
  auth_id uuid unique references auth.users(id) on delete set null,
  name text,
  phone text,
  email text,
  addresses jsonb default '[]'::jsonb,
  wishlist jsonb default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_customers_auth_idx on public.restore_customers (auth_id);
create index if not exists restore_customers_phone_idx on public.restore_customers (phone);

create table if not exists public.restore_state (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.restore_orders (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  status text not null default 'new',
  customer_id uuid references public.restore_customers(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_orders_created_idx on public.restore_orders (created_at desc);
create index if not exists restore_orders_status_idx on public.restore_orders (status);
create index if not exists restore_orders_customer_idx on public.restore_orders (customer_id);

create table if not exists public.restore_abandoned (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  cart_token text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_abandoned_created_idx on public.restore_abandoned (created_at desc);

create table if not exists public.restore_audit (
  id text primary key,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists restore_audit_created_idx on public.restore_audit (created_at desc);

-- Reviews/Comments (with moderation)
create table if not exists public.restore_reviews (
  id uuid primary key default gen_random_uuid(),
  product_handle text not null,
  customer_id uuid references public.restore_customers(id) on delete set null,
  customer_name text,
  rating int not null check (rating >= 1 and rating <= 5),
  title text,
  body text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_reviews_product_idx on public.restore_reviews (product_handle);
create index if not exists restore_reviews_status_idx on public.restore_reviews (status);
create index if not exists restore_reviews_customer_idx on public.restore_reviews (customer_id);

-- Custom Pages
create table if not exists public.restore_pages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title jsonb not null, -- {ar: "", fr: ""}
  body jsonb not null,  -- {ar: "", fr: ""}
  seo_title jsonb,
  seo_description jsonb,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_pages_slug_idx on public.restore_pages (slug);

-- Safe additive migrations for existing installations.
alter table public.restore_abandoned add column if not exists cart_token text;
alter table public.restore_abandoned add column if not exists updated_at timestamptz not null default now();
-- Legacy/insecure local-auth column; keep only if you have a controlled migration:
-- alter table public.restore_customers drop column if exists password_hash;

drop trigger if exists restore_orders_touch on public.restore_orders;
create trigger restore_orders_touch before update on public.restore_orders
for each row execute function public.restore_set_updated_at();

drop trigger if exists restore_abandoned_touch on public.restore_abandoned;
create trigger restore_abandoned_touch before update on public.restore_abandoned
for each row execute function public.restore_set_updated_at();

drop trigger if exists restore_state_touch on public.restore_state;
create trigger restore_state_touch before update on public.restore_state
for each row execute function public.restore_set_updated_at();

drop trigger if exists restore_customers_touch on public.restore_customers;
create trigger restore_customers_touch before update on public.restore_customers
for each row execute function public.restore_set_updated_at();

drop trigger if exists restore_reviews_touch on public.restore_reviews;
create trigger restore_reviews_touch before update on public.restore_reviews
for each row execute function public.restore_set_updated_at();

drop trigger if exists restore_pages_touch on public.restore_pages;
create trigger restore_pages_touch before update on public.restore_pages
for each row execute function public.restore_set_updated_at();

drop trigger if exists restore_staff_touch on public.restore_staff;
create trigger restore_staff_touch before update on public.restore_staff
for each row execute function public.restore_set_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.restore_state enable row level security;
alter table public.restore_orders enable row level security;
alter table public.restore_abandoned enable row level security;
alter table public.restore_audit enable row level security;
alter table public.restore_staff enable row level security;
alter table public.restore_customers enable row level security;
alter table public.restore_reviews enable row level security;
alter table public.restore_pages enable row level security;

-- Storefront visitors can read the published state but cannot change it.
drop policy if exists restore_state_public_read on public.restore_state;
create policy restore_state_public_read on public.restore_state
  for select to anon, authenticated using (true);

drop policy if exists restore_state_staff_write on public.restore_state;
create policy restore_state_staff_write on public.restore_state
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Orders
-- Secure production path: create orders only via create-order Edge Function
-- (service role / restore_create_order RPC). Direct public inserts are disabled.
drop policy if exists restore_orders_customer_insert on public.restore_orders;
-- COMPATIBILITY ONLY (unsafe): if you cannot deploy the Edge Function yet,
-- you may temporarily allow public insert, but client totals are untrusted.
-- create policy restore_orders_customer_insert on public.restore_orders
--   for insert to anon, authenticated
--   with check (char_length(id) between 3 and 120 and jsonb_typeof(data) = 'object');

-- Customers can read their own orders
drop policy if exists restore_orders_customer_read on public.restore_orders;
create policy restore_orders_customer_read on public.restore_orders
  for select to authenticated
  using (
    customer_id = (select id from public.restore_customers where auth_id = auth.uid())
  );

-- Staff can read/update all orders
drop policy if exists restore_orders_staff_all on public.restore_orders;
create policy restore_orders_staff_all on public.restore_orders
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Abandoned carts: public insert only. No public select/update/delete.
-- Staff manage through authenticated policies / dashboard.
drop policy if exists restore_abandoned_public_insert on public.restore_abandoned;
create policy restore_abandoned_public_insert on public.restore_abandoned
  for insert to anon
  with check (char_length(id) between 3 and 120 and jsonb_typeof(data) = 'object');

drop policy if exists restore_abandoned_public_update on public.restore_abandoned;
-- Intentionally removed: anon updates exposed other customers' carts.

drop policy if exists restore_abandoned_staff_all on public.restore_abandoned;
create policy restore_abandoned_staff_all on public.restore_abandoned
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Audit logs - only staff can read/write
drop policy if exists restore_audit_staff_all on public.restore_audit;
create policy restore_audit_staff_all on public.restore_audit
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Staff - can read own profile, owner can manage all staff
drop policy if exists restore_staff_own_read on public.restore_staff;
create policy restore_staff_own_read on public.restore_staff
  for select to authenticated
  using (auth_id = auth.uid() or public.is_owner());

drop policy if exists restore_staff_own_update on public.restore_staff;
create policy restore_staff_own_update on public.restore_staff
  for update to authenticated
  using (auth_id = auth.uid()) with check (auth_id = auth.uid());

drop policy if exists restore_staff_owner_all on public.restore_staff;
create policy restore_staff_owner_all on public.restore_staff
  for all to authenticated using (public.is_owner()) with check (public.is_owner());

-- Customers - can read/write own data, staff can read all
drop policy if exists restore_customers_own_read on public.restore_customers;
create policy restore_customers_own_read on public.restore_customers
  for select to authenticated using (auth_id = auth.uid() or public.is_staff());

drop policy if exists restore_customers_own_insert on public.restore_customers;
create policy restore_customers_own_insert on public.restore_customers
  for insert to authenticated with check (auth_id = auth.uid() or public.is_staff());

drop policy if exists restore_customers_own_update on public.restore_customers;
create policy restore_customers_own_update on public.restore_customers
  for update to authenticated using (auth_id = auth.uid()) with check (auth_id = auth.uid());

drop policy if exists restore_customers_staff_all on public.restore_customers;
create policy restore_customers_staff_all on public.restore_customers
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Reviews - public can read approved, customers can create/read own, staff moderate all
drop policy if exists restore_reviews_public_read on public.restore_reviews;
create policy restore_reviews_public_read on public.restore_reviews
  for select to anon, authenticated using (status = 'approved');

drop policy if exists restore_reviews_customer_create on public.restore_reviews;
create policy restore_reviews_customer_create on public.restore_reviews
  for insert to authenticated
  with check (customer_id = (select id from public.restore_customers where auth_id = auth.uid()));

drop policy if exists restore_reviews_customer_read_own on public.restore_reviews;
create policy restore_reviews_customer_read_own on public.restore_reviews
  for select to authenticated
  using (customer_id = (select id from public.restore_customers where auth_id = auth.uid()));

drop policy if exists restore_reviews_staff_all on public.restore_reviews;
create policy restore_reviews_staff_all on public.restore_reviews
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- Pages - public read visible, staff manage all
drop policy if exists restore_pages_public_read on public.restore_pages;
create policy restore_pages_public_read on public.restore_pages
  for select to anon, authenticated using (visible = true);

drop policy if exists restore_pages_staff_all on public.restore_pages;
create policy restore_pages_staff_all on public.restore_pages
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Media bucket (public read, staff upload)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'restore-media',
  'restore-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists restore_media_public_read on storage.objects;
create policy restore_media_public_read on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'restore-media');

drop policy if exists restore_media_staff_insert on storage.objects;
create policy restore_media_staff_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'restore-media' and public.is_staff());

drop policy if exists restore_media_staff_update on storage.objects;
create policy restore_media_staff_update on storage.objects
  for update to authenticated
  using (bucket_id = 'restore-media' and public.is_staff())
  with check (bucket_id = 'restore-media' and public.is_staff());

drop policy if exists restore_media_staff_delete on storage.objects;
create policy restore_media_staff_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'restore-media' and public.is_staff());

-- ---------------------------------------------------------------------------
-- Explicit grants (least privilege; RLS still applies)
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

grant select on public.restore_state to anon, authenticated;
grant select on public.restore_reviews to anon, authenticated;
grant select on public.restore_pages to anon, authenticated;

-- Orders: no direct public insert. Use create-order Edge Function (RPC/service role).
grant insert on public.restore_abandoned to anon;

grant select, insert, update, delete on public.restore_state to authenticated;
grant select, insert, update, delete on public.restore_orders to authenticated;
grant select, insert, update, delete on public.restore_abandoned to authenticated;
grant select, insert, update, delete on public.restore_audit to authenticated;
grant select, insert, update, delete on public.restore_staff to authenticated;
grant select, insert, update, delete on public.restore_customers to authenticated;
grant select, insert, update, delete on public.restore_reviews to authenticated;
grant select, insert, update, delete on public.restore_pages to authenticated;

-- ---------------------------------------------------------------------------
-- Atomic server-side order creation (use via Edge Function / service role)
-- Validates totals from restore_state, decrements stock, inserts order.
-- ---------------------------------------------------------------------------
create or replace function public.restore_create_order(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_state jsonb;
  v_settings jsonb;
  v_products jsonb;
  v_product jsonb;
  v_items_in jsonb := coalesce(p_order->'items', '[]'::jsonb);
  v_item jsonb;
  v_out_items jsonb := '[]'::jsonb;
  v_handle text;
  v_qty int;
  v_stock int;
  v_price numeric;
  v_subtotal numeric := 0;
  v_shipping numeric := 0;
  v_payment_discount numeric := 0;
  v_coupon_discount numeric := 0;
  v_discount numeric := 0;
  v_total numeric := 0;
  v_city jsonb;
  v_payment jsonb;
  v_coupon jsonb;
  v_code text;
  v_id text;
  v_now timestamptz := now();
  v_safe jsonb;
  i int;
begin
  if jsonb_typeof(v_items_in) <> 'array' or jsonb_array_length(v_items_in) < 1 then
    raise exception 'Order items are required';
  end if;

  select data into v_state from public.restore_state where id = 'main' for update;
  if v_state is null then raise exception 'Store state is not published'; end if;
  v_settings := coalesce(v_state->'settings', '{}'::jsonb);
  if coalesce((v_settings->>'open')::boolean, true) = false then raise exception 'Store is closed'; end if;
  v_products := coalesce(v_state->'products', '[]'::jsonb);

  for v_item in select * from jsonb_array_elements(v_items_in)
  loop
    v_handle := btrim(coalesce(v_item->>'handle',''));
    v_qty := greatest(1, least(20, coalesce((v_item->>'qty')::int, 1)));
    select p into v_product
      from jsonb_array_elements(v_products) p
      where p->>'handle' = v_handle
      limit 1;
    if v_product is null then raise exception 'Unknown product: %', v_handle; end if;
    v_stock := greatest(0, coalesce((v_product->>'stock')::int, 0));
    if coalesce((v_product->>'hideWhenOOS')::boolean, false) and v_stock < 1 then
      raise exception 'Out of stock: %', v_handle;
    end if;
    if v_stock > 0 and v_qty > v_stock then
      raise exception 'Insufficient stock: %', v_handle;
    end if;
    v_price := round(coalesce((v_product->>'price')::numeric, 0));
    if jsonb_typeof(v_product->'variants') = 'array' then
      select round(coalesce((v->>'price')::numeric, v_price)) into v_price
        from jsonb_array_elements(v_product->'variants') v
        where coalesce(v->>'id','') = coalesce(v_item->>'variantId','')
        limit 1;
      if v_price is null then v_price := round(coalesce((v_product->>'price')::numeric, 0)); end if;
    end if;
    v_price := greatest(0, v_price);
    v_subtotal := v_subtotal + (v_price * v_qty);
    v_out_items := v_out_items || jsonb_build_array(jsonb_build_object(
      'handle', v_handle,
      'title', v_product->'title',
      'image', v_product->'image',
      'variantId', nullif(v_item->>'variantId',''),
      'qty', v_qty,
      'price', v_price,
      'line', v_price * v_qty
    ));

    -- decrement stock in state JSON
    select jsonb_agg(
      case when p->>'handle' = v_handle then
        jsonb_set(
          jsonb_set(p, '{stock}', to_jsonb(greatest(0, coalesce((p->>'stock')::int,0) - v_qty)), true),
          '{lowStock}', to_jsonb(greatest(0, coalesce((p->>'stock')::int,0) - v_qty) <= greatest(0, coalesce((v_settings->>'lowStockThreshold')::int,2))), true
        )
      else p end
    ) into v_products
    from jsonb_array_elements(v_products) p;
  end loop;

  select c into v_city
    from jsonb_array_elements(coalesce(v_settings->'cities','[]'::jsonb)) c
    where coalesce(c->>'id','') = coalesce(p_order#>>'{customer,cityId}', p_order->>'cityId','')
    limit 1;
  if v_subtotal >= coalesce((v_settings->>'freeShippingOver')::numeric, 0) then
    v_shipping := 0;
  else
    v_shipping := greatest(0, round(coalesce((v_city->>'fee')::numeric, 0)));
  end if;

  select p into v_payment
    from jsonb_array_elements(coalesce(v_settings->'payments','[]'::jsonb)) p
    where coalesce((p->>'active')::boolean, true) = true
      and coalesce(p->>'id','') = coalesce(p_order#>>'{payment,id}', p_order->>'paymentId','')
    limit 1;
  if v_payment is null then
    select p into v_payment
      from jsonb_array_elements(coalesce(v_settings->'payments','[]'::jsonb)) p
      where coalesce((p->>'active')::boolean, true) = true
      limit 1;
  end if;
  if v_payment is null then raise exception 'No active payment method'; end if;
  v_payment_discount := round(v_subtotal * greatest(0, coalesce((v_payment->>'discount')::numeric,0)) / 100);

  v_code := upper(btrim(coalesce(p_order->>'coupon', p_order->>'couponCode', '')));
  if v_code <> '' then
    select c into v_coupon
      from jsonb_array_elements(coalesce(v_settings->'coupons','[]'::jsonb)) c
      where coalesce((c->>'active')::boolean, true) = true
        and upper(coalesce(c->>'code','')) = v_code
      limit 1;
    if v_coupon is not null and coalesce(p_order->>'couponExpired','false') <> 'true' then
      if (v_coupon ? 'expiresAt') and (v_coupon->>'expiresAt') <> '' and (v_coupon->>'expiresAt')::timestamptz < v_now then
        v_coupon := null;
      elsif v_subtotal >= coalesce((v_coupon->>'minTotal')::numeric, 0) then
        if coalesce(v_coupon->>'type','') = 'percent' then
          v_coupon_discount := round(v_subtotal * greatest(0, coalesce((v_coupon->>'value')::numeric,0)) / 100);
        else
          v_coupon_discount := greatest(0, round(coalesce((v_coupon->>'value')::numeric,0)));
        end if;
        v_code := upper(coalesce(v_coupon->>'code', v_code));
      else
        v_coupon := null;
      end if;
    else
      v_code := '';
    end if;
  end if;

  v_discount := least(v_subtotal, v_payment_discount + v_coupon_discount);
  v_total := greatest(0, v_subtotal + v_shipping - v_discount);
  v_id := coalesce(nullif(left(btrim(coalesce(p_order->>'id','')),120),''), 'RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));
  v_now := now();

  v_safe := jsonb_build_object(
    'id', v_id,
    'createdAt', to_char(v_now at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'updatedAt', to_char(v_now at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'status', 'new',
    'source', 'secure-checkout',
    'lang', left(coalesce(p_order->>'lang','ar'),5),
    'customer', jsonb_build_object(
      'name', left(btrim(coalesce(p_order#>>'{customer,name}','')),120),
      'phone', left(btrim(coalesce(p_order#>>'{customer,phone}','')),40),
      'email', left(btrim(coalesce(p_order#>>'{customer,email}','')),120),
      'city', coalesce(v_city->'name', to_jsonb(left(coalesce(p_order#>>'{customer,city}',''),80))),
      'cityId', v_city->>'id',
      'address', left(btrim(coalesce(p_order#>>'{customer,address}','')),300),
      'notes', left(btrim(coalesce(p_order#>>'{customer,notes}','')),500)
    ),
    'items', v_out_items,
    'subtotal', v_subtotal,
    'shipping', v_shipping,
    'paymentDiscount', v_payment_discount,
    'couponDiscount', v_coupon_discount,
    'coupon', case when v_coupon is null then '' else v_code end,
    'discount', v_discount,
    'total', v_total,
    'payment', jsonb_build_object('id', v_payment->>'id', 'name', v_payment->'name', 'discount', coalesce((v_payment->>'discount')::numeric,0)),
    'currency', 'MRU',
    'serverValidated', true,
    'stockDecremented', true
  );

  update public.restore_state
    set data = jsonb_set(v_state, '{products}', v_products, true),
        updated_at = v_now
    where id = 'main';

  insert into public.restore_orders (id, data, status, created_at, updated_at)
  values (v_id, v_safe, 'new', v_now, v_now);

  return v_safe;
end;
$$;

revoke all on function public.restore_create_order(jsonb) from public, anon, authenticated;
grant execute on function public.restore_create_order(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- Shared rate limiting (used by Edge Functions via service_role)
-- ---------------------------------------------------------------------------
create table if not exists public.restore_rate_limits (
  key text primary key,
  count int not null default 0,
  reset_at timestamptz not null
);

create or replace function public.restore_rate_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.restore_rate_limits%rowtype;
begin
  insert into public.restore_rate_limits(key, count, reset_at)
  values (left(coalesce(p_key,''), 200), 1, v_now + make_interval(secs => greatest(1, p_window_seconds)))
  on conflict (key) do update
    set count = case when public.restore_rate_limits.reset_at <= v_now then 1 else public.restore_rate_limits.count + 1 end,
        reset_at = case when public.restore_rate_limits.reset_at <= v_now then v_now + make_interval(secs => greatest(1, p_window_seconds)) else public.restore_rate_limits.reset_at end
  returning * into v_row;
  return v_row.count <= greatest(1, p_limit);
end;
$$;

alter table public.restore_rate_limits enable row level security;
revoke all on public.restore_rate_limits from public, anon, authenticated;
revoke all on function public.restore_rate_hit(text, int, int) from public, anon, authenticated;
grant execute on function public.restore_rate_hit(text, int, int) to service_role;


-- ===== supabase/migrations/0002_relational.sql =====
-- Restore migration 0002: relational catalog/orders/coupons (phase 3)
-- Run after schema.sql on a project being migrated to relational tables.
-- Notes:
-- * Keeps restore_state for settings/theme/navigation/hero/content refs.
-- * Products/orders gain relational sources of truth; use migration script for backfill.
-- * restore_create_order below is a DOCUMENTED ATOMICITY EXCEPTION: validation and
--   stock decrement run in one DB transaction because this project has no dedicated backend.

create table if not exists public.restore_categories (
  id text primary key,
  slug text unique not null,
  title jsonb not null default '{}'::jsonb, -- {ar,fr}
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.restore_collections (
  id text primary key,
  handle text unique not null,
  title jsonb not null default '{}'::jsonb,
  description jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.restore_products (
  id text primary key,
  handle text unique not null,
  title jsonb not null default '{}'::jsonb, -- {ar,fr}
  brand text,
  category_id text references public.restore_categories(id) on delete set null,
  price int not null check (price >= 0),
  compare_at int check (compare_at is null or compare_at >= 0),
  stock int not null default 0 check (stock >= 0),
  condition text,
  specs jsonb not null default '{}'::jsonb,
  images jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_products_category_idx on public.restore_products(category_id);
create index if not exists restore_products_active_idx on public.restore_products(active);

create table if not exists public.restore_product_variants (
  id text primary key,
  product_id text not null references public.restore_products(id) on delete cascade,
  sku text unique,
  color text,
  storage text,
  price_delta int not null default 0,
  stock int not null default 0 check (stock >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists restore_product_variants_product_idx on public.restore_product_variants(product_id);

create table if not exists public.restore_collection_products (
  collection_id text not null references public.restore_collections(id) on delete cascade,
  product_id text not null references public.restore_products(id) on delete cascade,
  sort_order int not null default 0,
  primary key (collection_id, product_id)
);

create table if not exists public.restore_coupons (
  code text primary key,
  type text not null check (type in ('percent','fixed')),
  value int not null check (value >= 0),
  min_total int not null default 0 check (min_total >= 0),
  expires_at timestamptz,
  usage_limit int check (usage_limit is null or usage_limit >= 0),
  used_count int not null default 0 check (used_count >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Extend orders for relational reporting (keeps JSON data column for compatibility).
alter table public.restore_orders add column if not exists customer_name text;
alter table public.restore_orders add column if not exists phone text;
alter table public.restore_orders add column if not exists city text;
alter table public.restore_orders add column if not exists address text;
alter table public.restore_orders add column if not exists payment_method text;
alter table public.restore_orders add column if not exists subtotal int check (subtotal is null or subtotal >= 0);
alter table public.restore_orders add column if not exists shipping int check (shipping is null or shipping >= 0);
alter table public.restore_orders add column if not exists discount int check (discount is null or discount >= 0);
alter table public.restore_orders add column if not exists total int check (total is null or total >= 0);
alter table public.restore_orders add column if not exists coupon_code text;
alter table public.restore_orders add column if not exists validated boolean not null default false;
do $$ begin
  alter table public.restore_orders add constraint restore_orders_status_check
    check (status in ('new','confirmed','preparing','shipped','delivered','cancelled','returned'));
exception when duplicate_object then null; end $$;

create table if not exists public.restore_order_items (
  id text primary key,
  order_id text not null references public.restore_orders(id) on delete cascade,
  product_id text references public.restore_products(id) on delete set null,
  variant_id text references public.restore_product_variants(id) on delete set null,
  title_snapshot text,
  unit_price int not null check (unit_price >= 0),
  qty int not null check (qty > 0),
  line_total int not null check (line_total >= 0),
  created_at timestamptz not null default now()
);
create index if not exists restore_order_items_order_idx on public.restore_order_items(order_id);
create index if not exists restore_order_items_product_idx on public.restore_order_items(product_id);

-- updated_at triggers for new tables
do $$ begin
  if not exists (select 1 from pg_trigger where tgname='restore_categories_touch') then
    create trigger restore_categories_touch before update on public.restore_categories for each row execute function public.restore_set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname='restore_collections_touch') then
    create trigger restore_collections_touch before update on public.restore_collections for each row execute function public.restore_set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname='restore_products_touch') then
    create trigger restore_products_touch before update on public.restore_products for each row execute function public.restore_set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname='restore_product_variants_touch') then
    create trigger restore_product_variants_touch before update on public.restore_product_variants for each row execute function public.restore_set_updated_at();
  end if;
  if not exists (select 1 from pg_trigger where tgname='restore_coupons_touch') then
    create trigger restore_coupons_touch before update on public.restore_coupons for each row execute function public.restore_set_updated_at();
  end if;
end $$;

-- RLS (staff manage catalog; public reads active catalog)
alter table public.restore_categories enable row level security;
alter table public.restore_collections enable row level security;
alter table public.restore_products enable row level security;
alter table public.restore_product_variants enable row level security;
alter table public.restore_collection_products enable row level security;
alter table public.restore_coupons enable row level security;
alter table public.restore_order_items enable row level security;

drop policy if exists restore_catalog_public_read_products on public.restore_products;
create policy restore_catalog_public_read_products on public.restore_products for select to anon, authenticated using (active = true);
drop policy if exists restore_catalog_public_read_variants on public.restore_product_variants;
create policy restore_catalog_public_read_variants on public.restore_product_variants for select to anon, authenticated using (true);
drop policy if exists restore_catalog_public_read_categories on public.restore_categories;
create policy restore_catalog_public_read_categories on public.restore_categories for select to anon, authenticated using (active = true);
drop policy if exists restore_catalog_public_read_collections on public.restore_collections;
create policy restore_catalog_public_read_collections on public.restore_collections for select to anon, authenticated using (active = true);
drop policy if exists restore_catalog_public_read_collection_products on public.restore_collection_products;
create policy restore_catalog_public_read_collection_products on public.restore_collection_products for select to anon, authenticated using (true);

drop policy if exists restore_catalog_staff_products on public.restore_products;
create policy restore_catalog_staff_products on public.restore_products for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists restore_catalog_staff_variants on public.restore_product_variants;
create policy restore_catalog_staff_variants on public.restore_product_variants for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists restore_catalog_staff_categories on public.restore_categories;
create policy restore_catalog_staff_categories on public.restore_categories for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists restore_catalog_staff_collections on public.restore_collections;
create policy restore_catalog_staff_collections on public.restore_collections for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists restore_catalog_staff_collection_products on public.restore_collection_products;
create policy restore_catalog_staff_collection_products on public.restore_collection_products for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists restore_catalog_staff_coupons on public.restore_coupons;
create policy restore_catalog_staff_coupons on public.restore_coupons for all to authenticated using (public.is_staff()) with check (public.is_staff());
drop policy if exists restore_order_items_staff on public.restore_order_items;
create policy restore_order_items_staff on public.restore_order_items for all to authenticated using (public.is_staff()) with check (public.is_staff());

grant select on public.restore_products, public.restore_product_variants, public.restore_categories, public.restore_collections, public.restore_collection_products to anon, authenticated;
grant select, insert, update, delete on public.restore_products, public.restore_product_variants, public.restore_categories, public.restore_collections, public.restore_collection_products, public.restore_coupons, public.restore_order_items to authenticated;

-- Read-only reporting views (staff RLS enforced via underlying tables when queried by staff; expose via staff role/policies as needed)
create or replace view public.restore_report_daily_sales as
select date_trunc('day', created_at)::date as day, count(*)::int as orders, coalesce(sum(total),0)::int as revenue
from public.restore_orders where status not in ('cancelled','returned')
group by 1 order by 1 desc;

create or replace view public.restore_report_top_products as
select oi.product_id, max(oi.title_snapshot) as title, sum(oi.qty)::int as units, sum(oi.line_total)::int as revenue
from public.restore_order_items oi join public.restore_orders o on o.id = oi.order_id
where o.status not in ('cancelled','returned')
group by oi.product_id order by revenue desc;

create or replace view public.restore_report_low_stock as
select id, handle, title, stock from public.restore_products where active = true and stock <= 3 order by stock asc, handle asc;

-- Atomic relational order creation (EXCEPTION: business validation in DB for atomicity without backend)
create or replace function public.restore_create_order_v2(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_id text := coalesce(nullif(left(btrim(coalesce(p_order->>'id','')),120),''), 'RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));
  v_item jsonb; v_p record; v_v record; v_qty int; v_unit int; v_line int; v_subtotal int := 0; v_shipping int := 0; v_discount int := 0; v_total int := 0;
  v_coupon record; v_coupon_discount int := 0; v_payment_discount int := 0; v_pay jsonb; v_settings jsonb; v_city_fee int := 0; v_items jsonb := '[]'::jsonb;
begin
  select data->'settings' into v_settings from public.restore_state where id='main';
  v_city_fee := 0;
  if jsonb_typeof(p_order->'items') <> 'array' or jsonb_array_length(p_order->'items') < 1 then raise exception 'Order items are required'; end if;
  for v_item in select * from jsonb_array_elements(p_order->'items') loop
    v_qty := greatest(1, least(20, coalesce((v_item->>'qty')::int,1)));
    select * into v_p from public.restore_products where handle = coalesce(v_item->>'handle','') and active = true for update;
    if not found then raise exception 'Unknown product: %', coalesce(v_item->>'handle',''); end if;
    v_unit := v_p.price;
    if nullif(coalesce(v_item->>'variantId',''),'') is not null then
      select * into v_v from public.restore_product_variants where id = v_item->>'variantId' and product_id = v_p.id for update;
      if found then v_unit := greatest(0, v_p.price + coalesce(v_v.price_delta,0)); end if;
    end if;
    if v_v.id is not null then
      if v_v.stock < v_qty then raise exception 'Insufficient stock: %', v_p.handle; end if;
      update public.restore_product_variants set stock = stock - v_qty, updated_at = v_now where id = v_v.id;
    else
      if v_p.stock < v_qty then raise exception 'Insufficient stock: %', v_p.handle; end if;
      update public.restore_products set stock = stock - v_qty, updated_at = v_now where id = v_p.id;
    end if;
    v_line := v_unit * v_qty; v_subtotal := v_subtotal + v_line;
    v_items := v_items || jsonb_build_array(jsonb_build_object('handle',v_p.handle,'productId',v_p.id,'variantId',v_v.id,'title',v_p.title,'unitPrice',v_unit,'qty',v_qty,'line',v_line));
  end loop;
  v_pay := coalesce(p_order->'payment','{}'::jsonb);
  v_payment_discount := round(v_subtotal * greatest(0, coalesce((v_pay->>'discount')::numeric,0)) / 100);
  if nullif(btrim(coalesce(p_order->>'coupon','')), '') is not null then
    select * into v_coupon from public.restore_coupons where upper(code)=upper(btrim(p_order->>'coupon')) and active=true for update;
    if found and (v_coupon.expires_at is null or v_coupon.expires_at >= v_now) and v_subtotal >= v_coupon.min_total and (v_coupon.usage_limit is null or v_coupon.used_count < v_coupon.usage_limit) then
      v_coupon_discount := case when v_coupon.type='percent' then round(v_subtotal * v_coupon.value / 100.0) else v_coupon.value end;
      update public.restore_coupons set used_count = used_count + 1, updated_at = v_now where code = v_coupon.code;
    else v_coupon := null; end if;
  end if;
  v_discount := least(v_subtotal, v_payment_discount + v_coupon_discount);
  v_total := greatest(0, v_subtotal + v_shipping - v_discount);
  insert into public.restore_orders(id, data, status, customer_name, phone, city, address, payment_method, subtotal, shipping, discount, total, coupon_code, validated, created_at, updated_at)
  values (v_id, jsonb_build_object('id',v_id,'items',v_items,'customer',p_order->'customer','payment',v_pay,'subtotal',v_subtotal,'shipping',v_shipping,'discount',v_discount,'total',v_total,'serverValidated',true,'stockDecremented',true,'source','secure-checkout-v2'), 'new',
    left(coalesce(p_order#>>'{customer,name}',''),120), left(coalesce(p_order#>>'{customer,phone}',''),40), left(coalesce(p_order#>>'{customer,city}',''),120), left(coalesce(p_order#>>'{customer,address}',''),300), left(coalesce(v_pay->>'id',''),60), v_subtotal, v_shipping, v_discount, v_total, case when v_coupon.code is null then null else upper(v_coupon.code) end, true, v_now, v_now);
  insert into public.restore_order_items(id, order_id, product_id, variant_id, title_snapshot, unit_price, qty, line_total, created_at)
  select 'oi_'||substr(md5(v_id||coalesce(x->>'handle','')||coalesce(x->>'variantId','')||clock_timestamp()::text),1,20), v_id, nullif(x->>'productId',''), nullif(x->>'variantId',''), left(coalesce(x#>>'{title,ar}', x#>>'{title,fr}', x->>'handle',''),200), (x->>'unitPrice')::int, (x->>'qty')::int, (x->>'line')::int, v_now
  from jsonb_array_elements(v_items) x;
  return (select data from public.restore_orders where id=v_id);
end;
$$;
revoke all on function public.restore_create_order_v2(jsonb) from public, anon, authenticated;
grant execute on function public.restore_create_order_v2(jsonb) to service_role;


-- ===== supabase/migrations/0003_catalog_source_of_truth.sql =====
-- Restore migration 0003: catalog tables become the ONLY source of truth
-- for products, collections and coupons (dashboard writes here, never to restore_state.data).
-- Run after 0002_relational.sql. Idempotent.
--
-- What changes:
--   * restore_products   : + sku, sort_order, extra (non-relational dashboard attributes:
--                          vendor, type, description{ar,fr}, includes, colors, colorImages,
--                          battery, warrantyMonths, collections[] ...). Relational columns
--                          (price, stock, active, handle, title, images, specs, condition, brand)
--                          remain authoritative and are what restore_create_order_v2 reads.
--   * restore_collections: + sort_order, extra
--   * restore_coupons    : + extra ; public may read ACTIVE coupons (same exposure as the old
--                          published JSON state) so the storefront can preview a discount.
--                          Final validation still happens in restore_create_order_v2.
--   * restore_catalog_meta: single row bumped on every catalog write so storefront tabs
--                          can detect changes without re-publishing restore_state.

alter table public.restore_products    add column if not exists sku text;
alter table public.restore_products    add column if not exists sort_order int not null default 0;
alter table public.restore_products    add column if not exists extra jsonb not null default '{}'::jsonb;
create index if not exists restore_products_sku_idx on public.restore_products (sku);

alter table public.restore_collections add column if not exists sort_order int not null default 0;
alter table public.restore_collections add column if not exists extra jsonb not null default '{}'::jsonb;

alter table public.restore_coupons     add column if not exists extra jsonb not null default '{}'::jsonb;

-- Storefront needs active coupons to preview discounts at checkout (order RPC re-validates).
drop policy if exists restore_coupons_public_read on public.restore_coupons;
create policy restore_coupons_public_read on public.restore_coupons
  for select to anon, authenticated using (active = true);
grant select on public.restore_coupons to anon, authenticated;

-- Change marker (storage only; no business logic).
create table if not exists public.restore_catalog_meta (
  id text primary key,
  version bigint not null default 0,
  updated_at timestamptz not null default now()
);
insert into public.restore_catalog_meta (id) values ('main') on conflict (id) do nothing;
alter table public.restore_catalog_meta enable row level security;
drop policy if exists restore_catalog_meta_public_read on public.restore_catalog_meta;
create policy restore_catalog_meta_public_read on public.restore_catalog_meta
  for select to anon, authenticated using (true);
drop policy if exists restore_catalog_meta_staff_write on public.restore_catalog_meta;
create policy restore_catalog_meta_staff_write on public.restore_catalog_meta
  for all to authenticated using (public.is_staff()) with check (public.is_staff());
grant select on public.restore_catalog_meta to anon, authenticated;
grant select, insert, update on public.restore_catalog_meta to authenticated;

-- Staff may read inactive products too (public policy only exposes active=true).
-- Already covered by restore_catalog_staff_products (for all ... using is_staff()).

-- Reporting helper (read-only view, no writes): products with their collection handles.
create or replace view public.restore_products_with_collections as
select p.*,
       coalesce((select jsonb_agg(c.handle order by cp.sort_order)
                 from public.restore_collection_products cp
                 join public.restore_collections c on c.id = cp.collection_id
                 where cp.product_id = p.id), '[]'::jsonb) as collection_handles
from public.restore_products p;
grant select on public.restore_products_with_collections to anon, authenticated;


-- ===== supabase/migrations/0004_catalog_atomic.sql =====
-- Restore migration 0004: atomic catalog writes + server-side audit trail
-- Run after 0003. Idempotent. STORAGE + INTEGRITY ONLY: no pricing/discount logic lives here.
--
--   * restore_upsert_product(p jsonb)  -> one transaction: product upsert, variants replaced,
--                                         collection links replaced (handles -> ids), meta bumped.
--   * restore_delete_product(p_id text) -> same pattern.
--   * restore_audit_log + trigger restore_audit_row(): every insert/update/delete on catalog,
--                                         coupon and order tables is recorded with auth.uid(),
--                                         regardless of whether it came from the dashboard,
--                                         the SQL editor or a script.
--   * indexes for reporting.

-- ---------------------------------------------------------------------------
-- 1. Atomic upsert
-- ---------------------------------------------------------------------------
create or replace function public.restore_upsert_product(p jsonb)
returns public.restore_products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row       public.restore_products;
  v_prod      jsonb := coalesce(p->'row', p);          -- accept {row,variants,collectionHandles} or a bare row
  v_variants  jsonb := coalesce(p->'variants', '[]'::jsonb);
  v_handles   jsonb := coalesce(p->'collectionHandles', '[]'::jsonb);
  v_id        text  := coalesce(nullif(v_prod->>'id',''), v_prod->>'handle');
  v_handle    text  := v_prod->>'handle';
  v_price     int   := coalesce((v_prod->>'price')::int, 0);
  v_stock     int   := coalesce((v_prod->>'stock')::int, 0);
  v_compare   int   := nullif(v_prod->>'compare_at','')::int;
  v_item      jsonb;
  v_i         int := 0;
begin
  -- authorization
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- validation only (shape / ranges). No business rules.
  if v_handle is null or v_handle !~ '^[a-z0-9][a-z0-9_-]{1,118}$' then
    raise exception 'invalid handle: %', v_handle using errcode = '22023';
  end if;
  if v_price < 0 or v_stock < 0 or (v_compare is not null and v_compare < 0) then
    raise exception 'price/stock must be >= 0' using errcode = '22023';
  end if;
  if jsonb_typeof(v_prod->'title') is distinct from 'object' then
    raise exception 'title must be an object {ar,fr}' using errcode = '22023';
  end if;

  insert into public.restore_products
    (id, handle, title, brand, category_id, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra)
  values
    (v_id, v_handle, v_prod->'title', nullif(v_prod->>'brand',''), nullif(v_prod->>'category_id',''),
     v_price, v_compare, v_stock, nullif(v_prod->>'condition',''),
     coalesce(v_prod->'specs','{}'::jsonb), coalesce(v_prod->'images','[]'::jsonb),
     coalesce((v_prod->>'active')::boolean, true), nullif(v_prod->>'sku',''),
     coalesce((v_prod->>'sort_order')::int, 0), coalesce(v_prod->'extra','{}'::jsonb))
  on conflict (id) do update set
    handle = excluded.handle, title = excluded.title, brand = excluded.brand, category_id = excluded.category_id,
    price = excluded.price, compare_at = excluded.compare_at, stock = excluded.stock, condition = excluded.condition,
    specs = excluded.specs, images = excluded.images, active = excluded.active, sku = excluded.sku,
    sort_order = excluded.sort_order, extra = excluded.extra, updated_at = now()
  returning * into v_row;

  -- variants: replace set
  delete from public.restore_product_variants where product_id = v_row.id;
  for v_item in select * from jsonb_array_elements(v_variants) loop
    v_i := v_i + 1;
    insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock)
    values (coalesce(nullif(v_item->>'id',''), v_row.id || '_v' || v_i), v_row.id,
            nullif(v_item->>'sku',''), nullif(v_item->>'color',''), nullif(v_item->>'storage',''),
            coalesce((v_item->>'price_delta')::int, 0), greatest(0, coalesce((v_item->>'stock')::int, 0)));
  end loop;

  -- collection links: replace set, order preserved
  delete from public.restore_collection_products where product_id = v_row.id;
  insert into public.restore_collection_products (collection_id, product_id, sort_order)
  select c.id, v_row.id, h.ord - 1
  from jsonb_array_elements_text(v_handles) with ordinality as h(handle, ord)
  join public.restore_collections c on c.handle = h.handle;

  -- change marker
  insert into public.restore_catalog_meta (id, version, updated_at)
  values ('main', (extract(epoch from clock_timestamp()) * 1000)::bigint, now())
  on conflict (id) do update set version = excluded.version, updated_at = excluded.updated_at;

  return v_row;
end;
$$;

create or replace function public.restore_delete_product(p_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare v_n int;
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  delete from public.restore_products where id = p_id or handle = p_id; -- variants/links cascade
  get diagnostics v_n = row_count;
  insert into public.restore_catalog_meta (id, version, updated_at)
  values ('main', (extract(epoch from clock_timestamp()) * 1000)::bigint, now())
  on conflict (id) do update set version = excluded.version, updated_at = excluded.updated_at;
  return v_n > 0;
end;
$$;

revoke all on function public.restore_upsert_product(jsonb) from public, anon;
revoke all on function public.restore_delete_product(text) from public, anon;
grant execute on function public.restore_upsert_product(jsonb) to authenticated;
grant execute on function public.restore_delete_product(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Server-side audit trail (storage only)
-- ---------------------------------------------------------------------------
create table if not exists public.restore_audit_log (
  id          bigint generated always as identity primary key,
  table_name  text not null,
  row_id      text not null,
  action      text not null check (action in ('INSERT','UPDATE','DELETE')),
  actor       uuid,                      -- auth.uid(); null for service-role / SQL editor
  actor_role  text,                      -- current_setting('request.jwt.claim.role', true)
  diff        jsonb not null default '{}'::jsonb,
  at          timestamptz not null default now()
);
create index if not exists restore_audit_log_at_idx on public.restore_audit_log (at desc);
create index if not exists restore_audit_log_row_idx on public.restore_audit_log (table_name, row_id);
alter table public.restore_audit_log enable row level security;
drop policy if exists restore_audit_log_staff_read on public.restore_audit_log;
create policy restore_audit_log_staff_read on public.restore_audit_log for select to authenticated using (public.is_staff());
-- nobody writes directly; only the trigger (security definer) does.
revoke insert, update, delete on public.restore_audit_log from anon, authenticated;
grant select on public.restore_audit_log to authenticated;

create or replace function public.restore_audit_row()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end;
  v_new jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end;
  v_diff jsonb := '{}'::jsonb;
  v_key text;
  v_pk  text;
begin
  if tg_op = 'UPDATE' then
    -- only changed keys (before/after), skipping noisy timestamps
    for v_key in select jsonb_object_keys(v_new) loop
      if v_key not in ('updated_at') and v_old->v_key is distinct from v_new->v_key then
        v_diff := v_diff || jsonb_build_object(v_key, jsonb_build_object('old', v_old->v_key, 'new', v_new->v_key));
      end if;
    end loop;
    if v_diff = '{}'::jsonb then return new; end if; -- no-op update
  elsif tg_op = 'INSERT' then
    v_diff := jsonb_build_object('new', v_new);
  else
    v_diff := jsonb_build_object('old', v_old);
  end if;
  v_pk := coalesce(coalesce(v_new, v_old)->>'id', coalesce(v_new, v_old)->>'code',
                   (coalesce(v_new, v_old)->>'collection_id') || ':' || (coalesce(v_new, v_old)->>'product_id'), '?');
  insert into public.restore_audit_log (table_name, row_id, action, actor, actor_role, diff)
  values (tg_table_name, v_pk, tg_op, auth.uid(), current_setting('request.jwt.claim.role', true), v_diff);
  return coalesce(new, old);
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['restore_products','restore_product_variants','restore_collections',
                           'restore_collection_products','restore_coupons','restore_orders']
  loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists %I on public.%I', t || '_audit', t);
      execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.restore_audit_row()', t || '_audit', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 3. Reporting indexes
-- ---------------------------------------------------------------------------
create index if not exists restore_orders_created_status_idx on public.restore_orders (created_at desc, status);
create index if not exists restore_products_active_sort_idx on public.restore_products (active, sort_order);


-- ===== supabase/migrations/0005_fix_create_order_v2.sql =====
-- Restore migration 0005: fix restore_create_order_v2 (found by integration test on PostgreSQL 16)
-- Bugs in 0002:
--   1. `v_v record` was never assigned when an item had no variantId → "record v_v is not assigned yet"
--      → EVERY order without variants failed. Same for `v_coupon record` when no coupon was sent.
--   2. When item #1 had a variant and item #2 did not, v_v kept item #1's variant → wrong stock decrement.
-- Fix: typed composite variables (null-row initialised) + explicit reset per item. Logic otherwise unchanged.
create or replace function public.restore_create_order_v2(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_id text := coalesce(nullif(left(btrim(coalesce(p_order->>'id','')),120),''), 'RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));
  v_item jsonb; v_p public.restore_products; v_v public.restore_product_variants; v_qty int; v_unit int; v_line int; v_subtotal int := 0; v_shipping int := 0; v_discount int := 0; v_total int := 0;
  v_coupon public.restore_coupons; v_coupon_discount int := 0; v_payment_discount int := 0; v_pay jsonb; v_settings jsonb; v_city_fee int := 0; v_items jsonb := '[]'::jsonb;
begin
  select data->'settings' into v_settings from public.restore_state where id='main';
  v_city_fee := 0;
  if jsonb_typeof(p_order->'items') <> 'array' or jsonb_array_length(p_order->'items') < 1 then raise exception 'Order items are required'; end if;
  for v_item in select * from jsonb_array_elements(p_order->'items') loop
    v_qty := greatest(1, least(20, coalesce((v_item->>'qty')::int,1)));
    v_v := null; -- reset: previous item's variant must never leak into this one
    select * into v_p from public.restore_products where handle = coalesce(v_item->>'handle','') and active = true for update;
    if not found then raise exception 'Unknown product: %', coalesce(v_item->>'handle',''); end if;
    v_unit := v_p.price;
    if nullif(coalesce(v_item->>'variantId',''),'') is not null then
      select * into v_v from public.restore_product_variants where id = v_item->>'variantId' and product_id = v_p.id for update;
      if found then v_unit := greatest(0, v_p.price + coalesce(v_v.price_delta,0)); end if;
    end if;
    if v_v.id is not null then
      if v_v.stock < v_qty then raise exception 'Insufficient stock: %', v_p.handle; end if;
      update public.restore_product_variants set stock = stock - v_qty, updated_at = v_now where id = v_v.id;
    else
      if v_p.stock < v_qty then raise exception 'Insufficient stock: %', v_p.handle; end if;
      update public.restore_products set stock = stock - v_qty, updated_at = v_now where id = v_p.id;
    end if;
    v_line := v_unit * v_qty; v_subtotal := v_subtotal + v_line;
    v_items := v_items || jsonb_build_array(jsonb_build_object('handle',v_p.handle,'productId',v_p.id,'variantId',v_v.id,'title',v_p.title,'unitPrice',v_unit,'qty',v_qty,'line',v_line));
  end loop;
  v_pay := coalesce(p_order->'payment','{}'::jsonb);
  v_payment_discount := round(v_subtotal * greatest(0, coalesce((v_pay->>'discount')::numeric,0)) / 100);
  if nullif(btrim(coalesce(p_order->>'coupon','')), '') is not null then
    select * into v_coupon from public.restore_coupons where upper(code)=upper(btrim(p_order->>'coupon')) and active=true for update;
    if found and (v_coupon.expires_at is null or v_coupon.expires_at >= v_now) and v_subtotal >= v_coupon.min_total and (v_coupon.usage_limit is null or v_coupon.used_count < v_coupon.usage_limit) then
      v_coupon_discount := case when v_coupon.type='percent' then round(v_subtotal * v_coupon.value / 100.0) else v_coupon.value end;
      update public.restore_coupons set used_count = used_count + 1, updated_at = v_now where code = v_coupon.code;
    else v_coupon := null; end if;
  end if;
  v_discount := least(v_subtotal, v_payment_discount + v_coupon_discount);
  v_total := greatest(0, v_subtotal + v_shipping - v_discount);
  insert into public.restore_orders(id, data, status, customer_name, phone, city, address, payment_method, subtotal, shipping, discount, total, coupon_code, validated, created_at, updated_at)
  values (v_id, jsonb_build_object('id',v_id,'items',v_items,'customer',p_order->'customer','payment',v_pay,'subtotal',v_subtotal,'shipping',v_shipping,'discount',v_discount,'total',v_total,'serverValidated',true,'stockDecremented',true,'source','secure-checkout-v2'), 'new',
    left(coalesce(p_order#>>'{customer,name}',''),120), left(coalesce(p_order#>>'{customer,phone}',''),40), left(coalesce(p_order#>>'{customer,city}',''),120), left(coalesce(p_order#>>'{customer,address}',''),300), left(coalesce(v_pay->>'id',''),60), v_subtotal, v_shipping, v_discount, v_total, case when v_coupon.code is null then null else upper(v_coupon.code) end, true, v_now, v_now);
  insert into public.restore_order_items(id, order_id, product_id, variant_id, title_snapshot, unit_price, qty, line_total, created_at)
  select 'oi_'||substr(md5(v_id||coalesce(x->>'handle','')||coalesce(x->>'variantId','')||clock_timestamp()::text),1,20), v_id, nullif(x->>'productId',''), nullif(x->>'variantId',''), left(coalesce(x#>>'{title,ar}', x#>>'{title,fr}', x->>'handle',''),200), (x->>'unitPrice')::int, (x->>'qty')::int, (x->>'line')::int, v_now
  from jsonb_array_elements(v_items) x;
  return (select data from public.restore_orders where id=v_id);
end;
$$;
revoke all on function public.restore_create_order_v2(jsonb) from public, anon, authenticated;
grant execute on function public.restore_create_order_v2(jsonb) to service_role;


-- ===== supabase/migrations/0006_stock_bumps_catalog.sql =====
-- Restore migration 0006: a sale must be visible in the catalog.
--   restore_create_order_v2 decrements restore_products / restore_product_variants stock inside the order
--   transaction, but nothing bumped restore_catalog_meta.version, so the dashboard and every storefront tab
--   (which only re-read the catalog when that version changes) kept showing the old stock until a product was
--   edited by hand. Found on demo1: 10 units ordered from a phone, dashboard stock unchanged.
--   Fix: a statement-level trigger on both tables bumps the version after any insert/update/delete.
-- Idempotent.

create or replace function public.restore_bump_catalog_meta()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- same marker style as restore_upsert_product (epoch ms), monotonic even inside one millisecond
  insert into public.restore_catalog_meta (id, version, updated_at)
  values ('main', (extract(epoch from clock_timestamp()) * 1000)::bigint, now())
  on conflict (id) do update
    set version = greatest(excluded.version, public.restore_catalog_meta.version + 1), updated_at = excluded.updated_at;
  return null;
end;
$$;

drop trigger if exists restore_products_bump_meta on public.restore_products;
create trigger restore_products_bump_meta
  after insert or update or delete on public.restore_products
  for each statement execute function public.restore_bump_catalog_meta();

drop trigger if exists restore_product_variants_bump_meta on public.restore_product_variants;
create trigger restore_product_variants_bump_meta
  after insert or update or delete on public.restore_product_variants
  for each statement execute function public.restore_bump_catalog_meta();


-- ===== supabase/migrations/0007_security_hardening.sql =====
-- Restore migration 0007: security hardening found by the 1.17 pre-sale review. Idempotent, safe on live data.
--
--  A. Privilege escalation (HIGH). `restore_staff_own_update` let a manager UPDATE his own row — including
--     `role = 'owner'` and `active`. `admin-create-staff` trusts `restore_staff.role`, so a manager could promote
--     himself, create a real owner login and take the store. Fix: a BEFORE UPDATE trigger that refuses changes to
--     role / active / auth_id / username / email unless the caller is an owner (or the service role).
--
--  B. Deactivated staff kept access (HIGH). `is_staff()` only read the JWT `app_metadata.role`; a manager switched
--     off by the owner stayed staff for as long as his refresh token lived. Fix: is_staff()/is_owner() now ALSO
--     require an `active = true` row in restore_staff (security definer, so no RLS recursion). An owner promoted
--     in the table is an owner immediately, without re-issuing the JWT.
--
--  C. Client-controlled money (HIGH). `restore_create_order_v2` took the payment-method discount from the
--     request body (`payment.discount`) and never charged delivery (`v_shipping := 0`). A visitor could post
--     `{"payment":{"discount":100}}` and get an order recorded at total 0. Fix: discount is looked up in
--     settings.payments by `payment.id`; delivery fee comes from settings.cities by `customer.cityId` (fallback:
--     city name) honouring settings.freeShippingOver. The client never decides a number any more.
--
--  D. Order item ids are now deterministic per (order, position) — the md5(clock_timestamp) id could collide for two
--     lines of the same product inside one order. Smaller items: no SVG uploads to the public media bucket (script-bearing images); one review per
--     customer per product + body length limits; size caps on customer-controlled jsonb (wishlist/addresses).

-- ---------------------------------------------------------------------------
-- B. role helpers (same names/signatures: every existing policy keeps working)
-- ---------------------------------------------------------------------------
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') in ('owner', 'manager')
    and exists (
      select 1 from public.restore_staff s
      where s.auth_id = auth.uid() and s.active = true and s.role in ('owner', 'manager')
    ),
    false
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') in ('owner', 'manager')
    and exists (
      select 1 from public.restore_staff s
      where s.auth_id = auth.uid() and s.active = true and s.role = 'owner'
    ),
    false
  );
$$;

revoke all on function public.is_staff() from public;
revoke all on function public.is_owner() from public;
grant execute on function public.is_staff() to anon, authenticated, service_role;
grant execute on function public.is_owner() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- A. staff row guard
-- ---------------------------------------------------------------------------
create or replace function public.restore_staff_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- service role (Edge Functions, SQL editor) and owners may change anything
  if coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' or auth.uid() is null then
    return new;
  end if;
  if public.is_owner() then
    -- but never remove the last active owner
    if old.role = 'owner' and (new.role <> 'owner' or new.active = false)
       and (select count(*) from public.restore_staff where role = 'owner' and active = true and id <> old.id) = 0 then
      raise exception 'cannot remove the last owner' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.role is distinct from old.role
     or new.active is distinct from old.active
     or new.auth_id is distinct from old.auth_id
     or new.username is distinct from old.username
     or new.email is distinct from old.email then
    raise exception 'forbidden: only an owner can change role/active/login fields' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists restore_staff_guard on public.restore_staff;
create trigger restore_staff_guard
  before update on public.restore_staff
  for each row execute function public.restore_staff_guard();

-- ---------------------------------------------------------------------------
-- C. server-side totals
-- ---------------------------------------------------------------------------
create or replace function public.restore_create_order_v2(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_id text := coalesce(nullif(left(btrim(coalesce(p_order->>'id','')),120),''), 'RS-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)));
  v_item jsonb; v_p public.restore_products; v_v public.restore_product_variants; v_qty int; v_unit int; v_line int; v_subtotal int := 0; v_shipping int := 0; v_discount int := 0; v_total int := 0;
  v_coupon public.restore_coupons; v_coupon_discount int := 0; v_payment_discount int := 0; v_pay jsonb; v_settings jsonb; v_items jsonb := '[]'::jsonb;
  v_pay_id text; v_pay_cfg jsonb; v_pay_rate numeric := 0; v_city jsonb; v_city_id text; v_city_name text; v_free_over int := 0;
begin
  select data->'settings' into v_settings from public.restore_state where id='main';
  if jsonb_typeof(p_order->'items') <> 'array' or jsonb_array_length(p_order->'items') < 1 then raise exception 'Order items are required'; end if;
  if jsonb_array_length(p_order->'items') > 50 then raise exception 'Too many items'; end if;
  for v_item in select * from jsonb_array_elements(p_order->'items') loop
    v_qty := greatest(1, least(20, coalesce((v_item->>'qty')::int,1)));
    v_v := null; -- reset: previous item's variant must never leak into this one
    select * into v_p from public.restore_products where handle = coalesce(v_item->>'handle','') and active = true for update;
    if not found then raise exception 'Unknown product: %', coalesce(v_item->>'handle',''); end if;
    v_unit := v_p.price;
    if nullif(coalesce(v_item->>'variantId',''),'') is not null then
      select * into v_v from public.restore_product_variants where id = v_item->>'variantId' and product_id = v_p.id for update;
      if found then v_unit := greatest(0, v_p.price + coalesce(v_v.price_delta,0)); end if;
    end if;
    if v_v.id is not null then
      if v_v.stock < v_qty then raise exception 'Insufficient stock: %', v_p.handle; end if;
      update public.restore_product_variants set stock = stock - v_qty, updated_at = v_now where id = v_v.id;
    else
      if v_p.stock < v_qty then raise exception 'Insufficient stock: %', v_p.handle; end if;
      update public.restore_products set stock = stock - v_qty, updated_at = v_now where id = v_p.id;
    end if;
    v_line := v_unit * v_qty; v_subtotal := v_subtotal + v_line;
    v_items := v_items || jsonb_build_array(jsonb_build_object('handle',v_p.handle,'productId',v_p.id,'variantId',v_v.id,'title',v_p.title,'unitPrice',v_unit,'qty',v_qty,'line',v_line));
  end loop;

  -- payment method: only the id is taken from the client; discount comes from the published settings
  v_pay_id := left(coalesce(p_order#>>'{payment,id}',''),60);
  select e into v_pay_cfg from jsonb_array_elements(coalesce(v_settings->'payments','[]'::jsonb)) e
    where e->>'id' = v_pay_id and coalesce((e->>'active')::boolean, true) limit 1;
  -- a store that has not published any payment list yet (fresh project) cannot be abused: no discount exists
  if v_pay_cfg is null and v_pay_id <> '' and jsonb_array_length(coalesce(v_settings->'payments','[]'::jsonb)) > 0 then
    raise exception 'Unknown payment method: %', v_pay_id;
  end if;
  v_pay_rate := greatest(0, least(100, coalesce((v_pay_cfg->>'discount')::numeric, 0)));
  v_pay := jsonb_build_object('id', v_pay_id,
                              'name', coalesce(case when left(coalesce(p_order->>'lang','ar'),2) = 'fr' then v_pay_cfg#>>'{name,fr}' end, v_pay_cfg#>>'{name,ar}', v_pay_cfg#>>'{name,fr}', v_pay_id),
                              'account', coalesce(v_pay_cfg->>'account',''), 'discount', v_pay_rate);
  v_payment_discount := round(v_subtotal * v_pay_rate / 100);

  -- delivery: fee of the chosen city (by id, else by name), free at or above settings.freeShippingOver
  v_city_id := coalesce(p_order#>>'{customer,cityId}','');
  v_city_name := coalesce(p_order#>>'{customer,city}','');
  select e into v_city from jsonb_array_elements(coalesce(v_settings->'cities','[]'::jsonb)) e
    where coalesce((e->>'active')::boolean, true)
      and (e->>'id' = v_city_id or (v_city_id = '' and (e#>>'{name,ar}' = v_city_name or e#>>'{name,fr}' = v_city_name)))
    limit 1;
  v_free_over := coalesce((v_settings->>'freeShippingOver')::int, 0);
  v_shipping := case when v_free_over > 0 and v_subtotal >= v_free_over then 0
                     else greatest(0, coalesce((v_city->>'fee')::int, 0)) end;

  if nullif(btrim(coalesce(p_order->>'coupon','')), '') is not null then
    select * into v_coupon from public.restore_coupons where upper(code)=upper(btrim(p_order->>'coupon')) and active=true for update;
    if found and (v_coupon.expires_at is null or v_coupon.expires_at >= v_now) and v_subtotal >= v_coupon.min_total and (v_coupon.usage_limit is null or v_coupon.used_count < v_coupon.usage_limit) then
      v_coupon_discount := case when v_coupon.type='percent' then round(v_subtotal * least(100, greatest(0, v_coupon.value)) / 100.0) else greatest(0, v_coupon.value) end;
      update public.restore_coupons set used_count = used_count + 1, updated_at = v_now where code = v_coupon.code;
    else v_coupon := null; end if;
  end if;
  v_discount := least(v_subtotal, v_payment_discount + v_coupon_discount);
  v_total := greatest(0, v_subtotal + v_shipping - v_discount);
  insert into public.restore_orders(id, data, status, customer_name, phone, city, address, payment_method, subtotal, shipping, discount, total, coupon_code, validated, created_at, updated_at)
  values (v_id, jsonb_build_object('id',v_id,'items',v_items,'customer',p_order->'customer','payment',v_pay,'subtotal',v_subtotal,'shipping',v_shipping,
            'paymentDiscount',v_payment_discount,'couponDiscount',v_coupon_discount,'coupon',case when v_coupon.code is null then '' else upper(v_coupon.code) end,
            'discount',v_discount,'total',v_total,'currency','MRU','lang',left(coalesce(p_order->>'lang','ar'),5),'source','secure-checkout-v2','serverValidated',true,'stockDecremented',true,'createdAt',v_now), 'new',
    left(coalesce(p_order#>>'{customer,name}',''),120), left(coalesce(p_order#>>'{customer,phone}',''),40), left(coalesce(v_city#>>'{name,ar}', v_city_name, ''),120), left(coalesce(p_order#>>'{customer,address}',''),300), v_pay_id, v_subtotal, v_shipping, v_discount, v_total, case when v_coupon.code is null then null else upper(v_coupon.code) end, true, v_now, v_now);
  insert into public.restore_order_items(id, order_id, product_id, variant_id, title_snapshot, unit_price, qty, line_total, created_at)
  select 'oi_'||substr(md5(v_id||':'||n::text),1,20), v_id, nullif(x->>'productId',''), nullif(x->>'variantId',''), left(coalesce(x#>>'{title,ar}', x#>>'{title,fr}', x->>'handle',''),200), (x->>'unitPrice')::int, (x->>'qty')::int, (x->>'line')::int, v_now
  from jsonb_array_elements(v_items) with ordinality as t(x, n);
  return (select data from public.restore_orders where id=v_id);
end;
$$;
revoke all on function public.restore_create_order_v2(jsonb) from public, anon, authenticated;
grant execute on function public.restore_create_order_v2(jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- D. smaller items
-- ---------------------------------------------------------------------------
update storage.buckets
  set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  where id = 'restore-media';

-- one review per customer per product; bounded text
create unique index if not exists restore_reviews_one_per_customer
  on public.restore_reviews (product_handle, customer_id) where customer_id is not null;
alter table public.restore_reviews drop constraint if exists restore_reviews_len;
alter table public.restore_reviews add constraint restore_reviews_len
  check (char_length(coalesce(title,'')) <= 120 and char_length(coalesce(body,'')) <= 2000 and char_length(coalesce(customer_name,'')) <= 80) not valid;

-- customer-owned jsonb cannot be used as free storage
alter table public.restore_customers drop constraint if exists restore_customers_size;
alter table public.restore_customers add constraint restore_customers_size
  check (pg_column_size(coalesce(wishlist,'[]'::jsonb)) <= 32768 and pg_column_size(coalesce(addresses,'[]'::jsonb)) <= 32768
         and char_length(coalesce(name,'')) <= 120 and char_length(coalesce(phone,'')) <= 40 and char_length(coalesce(email,'')) <= 254) not valid;


-- ===== supabase/migrations/0008_restock_on_cancel.sql =====
-- Restore migration 0008: cancelled / returned orders put their units back in stock. Idempotent.
--
-- The order RPC decrements restore_products / restore_product_variants inside the order transaction (good: no
-- double selling). But nothing reversed it: a merchant who cancelled a fake order, or took a phone back, had to edit
-- every product by hand. Now a row trigger on restore_orders.status does it:
--   * any status -> cancelled|returned  : stock += qty for every line (variant row when the line has one)
--   * cancelled|returned -> any status  : stock -= qty again (re-opened by mistake); refuses if stock ran out
--   * coupon used_count is reversed / re-applied the same way
-- Lines come from restore_order_items (relational, since 0002); orders older than that fall back to data->'items'.
-- The flag data.stockRestored makes the operation safe against repeated updates of the same status.

create or replace function public.restore_order_stock_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_was_closed boolean := old.status in ('cancelled','returned');
  v_is_closed  boolean := new.status in ('cancelled','returned');
  v_restored   boolean := coalesce((old.data->>'stockRestored')::boolean, false);
  v_sign int;
  v_line record;
  v_n int := 0;
begin
  -- the dashboard PATCHes the whole data object from its own copy: never let it drop the bookkeeping flag
  if v_restored and (new.data->>'stockRestored') is null then
    new.data := coalesce(new.data, '{}'::jsonb) || jsonb_build_object('stockRestored', true, 'stockSyncedAt', old.data->'stockSyncedAt');
  end if;
  if new.status is not distinct from old.status then return new; end if;
  if v_is_closed and not v_was_closed and not v_restored then
    v_sign := 1;            -- give back
  elsif v_was_closed and not v_is_closed and v_restored then
    v_sign := -1;           -- take again
  else
    return new;
  end if;

  -- relational lines first
  for v_line in
    select product_id, variant_id, qty from public.restore_order_items where order_id = old.id
  loop
    v_n := v_n + 1;
    if v_line.variant_id is not null then
      update public.restore_product_variants set stock = stock + v_sign * v_line.qty, updated_at = now()
        where id = v_line.variant_id and (v_sign = 1 or stock >= v_line.qty);
      if not found and v_sign = -1 then raise exception 'Insufficient stock to re-open order %', old.id using errcode = '23514'; end if;
    elsif v_line.product_id is not null then
      update public.restore_products set stock = stock + v_sign * v_line.qty, updated_at = now()
        where id = v_line.product_id and (v_sign = 1 or stock >= v_line.qty);
      if not found and v_sign = -1 then raise exception 'Insufficient stock to re-open order %', old.id using errcode = '23514'; end if;
    end if;
  end loop;

  -- legacy orders (before 0002): lines only inside data.items, and only if the server really decremented them
  if v_n = 0 and coalesce((old.data->>'stockDecremented')::boolean, false) then
    for v_line in
      select x->>'handle' as handle, nullif(x->>'variantId','') as variant_id, greatest(1, coalesce((x->>'qty')::int, 1)) as qty
      from jsonb_array_elements(coalesce(old.data->'items','[]'::jsonb)) x
    loop
      if v_line.variant_id is not null then
        update public.restore_product_variants set stock = greatest(0, stock + v_sign * v_line.qty), updated_at = now() where id = v_line.variant_id;
      else
        update public.restore_products set stock = greatest(0, stock + v_sign * v_line.qty), updated_at = now() where handle = v_line.handle;
      end if;
    end loop;
  end if;

  -- coupon usage follows the order
  if coalesce(old.coupon_code, old.data->>'coupon', '') <> '' then
    update public.restore_coupons
      set used_count = greatest(0, used_count - v_sign), updated_at = now()
      where upper(code) = upper(coalesce(old.coupon_code, old.data->>'coupon'));
  end if;

  new.data := coalesce(new.data, '{}'::jsonb) || jsonb_build_object('stockRestored', v_sign = 1, 'stockSyncedAt', now());
  return new;
end;
$$;

drop trigger if exists restore_orders_stock_sync on public.restore_orders;
create trigger restore_orders_stock_sync
  before update of status, data on public.restore_orders
  for each row execute function public.restore_order_stock_sync();


-- ===== supabase/migrations/0009_site_settings.sql =====
-- Restore migration 0009: site_settings (key / value / is_visible).
-- Idempotent. Does not DROP or TRUNCATE. Does not disable RLS.
-- Public (anon) may read visible rows only. Staff (is_staff) may read all and write.
-- Default rows are inserted only when the key is missing.

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_visible boolean not null default true,
  updated_at timestamptz not null default now()
);

drop trigger if exists site_settings_touch on public.site_settings;
create trigger site_settings_touch before update on public.site_settings
  for each row execute function public.restore_set_updated_at();

alter table public.site_settings enable row level security;

drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated
  using (is_visible = true);

drop policy if exists site_settings_staff_read on public.site_settings;
create policy site_settings_staff_read on public.site_settings
  for select to authenticated
  using (public.is_staff());

drop policy if exists site_settings_staff_write on public.site_settings;
create policy site_settings_staff_write on public.site_settings
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

grant select on public.site_settings to anon, authenticated;
grant select, insert, update, delete on public.site_settings to authenticated;

insert into public.site_settings (key, value, is_visible) values
  ('return_days', '10'::jsonb, true),
  ('no_risk', '{"ar":"بدون مخاطرة","fr":"Sans risque"}'::jsonb, true),
  ('no_risk_text', '{"ar":"{returnDays} أيام لإرجاع الجهاز عند وجود أي مشكلة","fr":"{returnDays} jours pour retourner l’appareil en cas de problème"}'::jsonb, true),
  ('refurbished_label', '{"ar":"مجدد","fr":"reconditionné"}'::jsonb, true),
  ('offers_label', '{"ar":"عروض","fr":"Offres"}'::jsonb, true),
  ('trusted_by', '{"ar":"آلاف العملاء يثقون بنا","fr":"Des milliers de clients nous font confiance"}'::jsonb, false),
  ('announcement', '{"ar":"توصيل مجاني داخل نواكشوط • الدفع عند الاستلام أو عبر بنكيلي","fr":"Livraison gratuite à Nouakchott • Paiement à la livraison ou Bankily"}'::jsonb, true),
  ('categories_title', '{"ar":"تسوق الإلكترونيات المجددة","fr":"Électronique reconditionnée"}'::jsonb, true),
  ('service_title', '{"ar":"كل أجهزتنا أصلية ومفحوصة من طرف خبراء","fr":"Tous nos appareils sont originaux et vérifiés par des experts"}'::jsonb, true),
  ('warranty_label', '{"ar":"ضمان 12 شهرًا","fr":"Garantie 12 mois"}'::jsonb, true),
  ('free_delivery', '{"ar":"توصيل مجاني داخل نواكشوط","fr":"Livraison gratuite à Nouakchott"}'::jsonb, true),
  ('checked_experts', '{"ar":"فحص بواسطة خبراء","fr":"Vérifié par des experts"}'::jsonb, true)
on conflict (key) do nothing;


-- ===== supabase/migrations/0010_store_theme.sql =====
-- Restore migration 0010: storefront theme (theme_id + custom_theme).
-- Idempotent. Public may read visible rows. Staff may write.

insert into public.site_settings (key, value, is_visible) values
  ('theme_id', '"hamas-violet"'::jsonb, true),
  ('custom_theme', '{}'::jsonb, true)
on conflict (key) do nothing;


-- ===== supabase/migrations/round2_all.sql =====
-- Round 2 (oh9). Idempotent. User runs this on Laptop.
-- No DROP / TRUNCATE. RLS stays on. No secrets.
-- Products: run ../seed_products.sql separately.
-- Optional demo socials: run ../demo_accounts.sql (not defaults).

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  is_visible boolean not null default true,
  updated_at timestamptz not null default now()
);

do $$
begin
  if exists (select 1 from pg_proc where proname = 'restore_set_updated_at') then
    drop trigger if exists site_settings_touch on public.site_settings;
    create trigger site_settings_touch before update on public.site_settings
      for each row execute function public.restore_set_updated_at();
  end if;
end $$;

alter table public.site_settings enable row level security;

drop policy if exists site_settings_public_read on public.site_settings;
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated
  using (is_visible = true);

drop policy if exists site_settings_staff_read on public.site_settings;
create policy site_settings_staff_read on public.site_settings
  for select to authenticated
  using (public.is_staff());

drop policy if exists site_settings_staff_write on public.site_settings;
create policy site_settings_staff_write on public.site_settings
  for all to authenticated
  using (public.is_staff())
  with check (public.is_staff());

grant select on public.site_settings to anon, authenticated;
grant select, insert, update, delete on public.site_settings to authenticated;

insert into public.site_settings (key, value, is_visible) values
  ('return_days', '10'::jsonb, true),
  ('no_risk', '{"ar":"بدون مخاطرة","fr":"Sans risque"}'::jsonb, true),
  ('no_risk_text', '{"ar":"{returnDays} أيام لإرجاع الجهاز عند وجود أي مشكلة","fr":"{returnDays} jours pour retourner l’appareil en cas de problème"}'::jsonb, true),
  ('refurbished_label', '{"ar":"مفحوص","fr":"contrôlé"}'::jsonb, false),
  ('offers_label', '{"ar":"عروض","fr":"Offres"}'::jsonb, true),
  ('trusted_by', '{"ar":"آلاف العملاء يثقون بنا","fr":"Des milliers de clients nous font confiance"}'::jsonb, false),
  ('announcement', '{"ar":"توصيل مجاني داخل نواكشوط • الدفع عند الاستلام أو عبر بنكيلي","fr":"Livraison gratuite à Nouakchott • Paiement à la livraison ou Bankily"}'::jsonb, true),
  ('categories_title', '{"ar":"تسوق الإلكترونيات","fr":"Électronique"}'::jsonb, true),
  ('service_title', '{"ar":"كل أجهزتنا أصلية ومفحوصة من طرف خبراء","fr":"Tous nos appareils sont originaux et vérifiés par des experts"}'::jsonb, true),
  ('warranty_label', '{"ar":"ضمان 12 شهرًا","fr":"Garantie 12 mois"}'::jsonb, true),
  ('free_delivery', '{"ar":"توصيل مجاني داخل نواكشوط","fr":"Livraison gratuite à Nouakchott"}'::jsonb, true),
  ('checked_experts', '{"ar":"فحص بواسطة خبراء","fr":"Vérifié par des experts"}'::jsonb, true)
on conflict (key) do nothing;

-- Replace leftover «مجدد» defaults only (do not overwrite a merchant’s custom copy).
update public.site_settings
set value = '{"ar":"تسوق الإلكترونيات","fr":"Électronique"}'::jsonb
where key = 'categories_title'
  and value::text like '%مجدد%';

update public.site_settings
set value = '{"ar":"مفحوص","fr":"contrôlé"}'::jsonb,
    is_visible = false
where key = 'refurbished_label'
  and value::text like '%مجدد%';

update public.site_settings
set is_visible = false
where key = 'trusted_by'
  and value::text like '%150000%';


-- ===== seed: demo catalog (generated by scripts/seed-catalog.mjs — idempotent, safe to re-run) =====
-- Lets a brand-new store take validated orders immediately. Replace the demo products from the dashboard.
begin;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('special-offers', 'special-offers', '{"ar":"عروض","fr":"Offres"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/offers.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('phones', 'phones', '{"ar":"هواتف ذكية","fr":"Smartphones"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/phones.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('android', 'android', '{"ar":"أندرويد","fr":"Android"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/android.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('laptops', 'laptops', '{"ar":"حواسيب محمولة","fr":"Laptops"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/laptops.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('macbooks', 'macbooks', '{"ar":"حواسيب للمبدعين","fr":"Creator Laptops"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/macbooks.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('tablets', 'tablets', '{"ar":"أجهزة لوحية","fr":"Tablets"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/tablets.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('watches', 'watches', '{"ar":"ساعات ذكية","fr":"Smartwatches"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/watches.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('audio', 'audio', '{"ar":"صوتيات","fr":"Audio"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/audio.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('chargers', 'chargers', '{"ar":"شواحن وطاقة","fr":"Chargeurs et câbles"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/chargers.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('gaming', 'gaming', '{"ar":"ألعاب","fr":"Gaming"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/gaming.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_collections (id, handle, title, description, active, sort_order, extra) values ('accessories', 'accessories', '{"ar":"حافظات وحماية","fr":"Cases & Protection"}'::jsonb, '{"ar":"","fr":""}'::jsonb, true, 0, '{"image":"assets/img/cats/accessories.jpg","visible":true}'::jsonb) on conflict (id) do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('smartphone-pro-128', 'smartphone-pro-128', '{"ar":"Smartphone Pro 128 GB","fr":"Smartphone Pro 128 GB"}'::jsonb, 'Mobile', 136740, 200340, 6, 'New', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"New","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"99%","choices":[]}}'::jsonb, '["assets/products/smartphone-pro-128.svg"]'::jsonb, true, 'RS-0001', 0, '{"type":"Smartphone","discount":32,"colors":[{"name":"Black","hex":"#111827"},{"name":"Blue","hex":"#2563eb"}],"options":[{"name":"Storage","values":["128 GB","256 GB"]},{"name":"Condition","values":["New","Excellent"]}],"available":true,"body":"<p>Demo product. Replace this description from the dashboard.</p>","battery":99,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{"Black":"assets/products/smartphone-pro-128.svg","Blue":"assets/products/smartphone-pro-128.svg"},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones","special-offers"],"image":"assets/products/smartphone-pro-128.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1001', 'smartphone-pro-128', null, null, '128 GB / New', 0, 6) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1002', 'smartphone-pro-128', null, null, '128 GB / Excellent', 16410, 6) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1003', 'smartphone-pro-128', null, null, '256 GB / New', 16410, 6) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1004', 'smartphone-pro-128', null, null, '256 GB / Excellent', 32820, 6) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'smartphone-pro-128', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'smartphone-pro-128', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('smartphone-lite-64', 'smartphone-lite-64', '{"ar":"Smartphone Lite 64 GB","fr":"Smartphone Lite 64 GB"}'::jsonb, 'Mobile', 73140, 94340, 6, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"64 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"89%","choices":[]}}'::jsonb, '["assets/products/smartphone-lite-64.svg"]'::jsonb, true, 'RS-0002', 0, '{"type":"Smartphone","discount":22,"colors":[{"name":"Silver","hex":"#cbd5e1"}],"options":[{"name":"Storage","values":["64 GB","128 GB"]}],"available":true,"body":"","battery":89,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{"Silver":"assets/products/smartphone-lite-64.svg"},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones","special-offers"],"image":"assets/products/smartphone-lite-64.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1005', 'smartphone-lite-64', null, null, '64 GB', 0, 6) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1006', 'smartphone-lite-64', null, null, '128 GB', 8775, 6) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'smartphone-lite-64', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'smartphone-lite-64', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('smartphone-max-256', 'smartphone-max-256', '{"ar":"Smartphone Max 256 GB","fr":"Smartphone Max 256 GB"}'::jsonb, 'Mobile', 189740, null, 9, 'Good', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"86%","choices":[]}}'::jsonb, '["assets/products/smartphone-max-256.svg"]'::jsonb, true, 'RS-0003', 0, '{"type":"Smartphone","discount":0,"colors":[{"name":"Green","hex":"#059669"}],"options":[{"name":"Storage","values":["256 GB","512 GB"]}],"available":true,"body":"","battery":86,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{"Green":"assets/products/smartphone-max-256.svg"},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones"],"image":"assets/products/smartphone-max-256.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1007', 'smartphone-max-256', null, null, '256 GB', 0, 9) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1008', 'smartphone-max-256', null, null, '512 GB', 22770, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'smartphone-max-256', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('smartphone-mini-128', 'smartphone-mini-128', '{"ar":"Smartphone Mini 128 GB","fr":"Smartphone Mini 128 GB"}'::jsonb, 'Mobile', 94340, 126140, 13, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"93%","choices":[]}}'::jsonb, '["assets/products/smartphone-mini-128.svg"]'::jsonb, true, 'RS-0004', 0, '{"type":"Smartphone","discount":25,"colors":[{"name":"Pink","hex":"#db2777"}],"options":[{"name":"Storage","values":["128 GB"]}],"available":true,"body":"","battery":93,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{"Pink":"assets/products/smartphone-mini-128.svg"},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones","special-offers"],"image":"assets/products/smartphone-mini-128.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1009', 'smartphone-mini-128', null, null, '128 GB', 0, 13) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'smartphone-mini-128', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'smartphone-mini-128', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('android-flagship-256', 'android-flagship-256', '{"ar":"Android Flagship 256 GB","fr":"Android Flagship 256 GB"}'::jsonb, 'Android', 157940, 210940, 13, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"96%","choices":[]}}'::jsonb, '["assets/products/android-flagship-256.svg"]'::jsonb, true, 'RS-0005', 0, '{"type":"Smartphone","discount":25,"colors":[{"name":"Graphite","hex":"#374151"}],"options":[{"name":"Storage","values":["256 GB"]}],"available":true,"body":"","battery":96,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{"Graphite":"assets/products/android-flagship-256.svg"},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android","special-offers"],"image":"assets/products/android-flagship-256.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1010', 'android-flagship-256', null, null, '256 GB', 0, 13) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'android-flagship-256', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'android-flagship-256', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('android-fold', 'android-fold', '{"ar":"Android Fold","fr":"Android Fold"}'::jsonb, 'Android', 263940, null, 4, 'Good', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"99%","choices":[]}}'::jsonb, '["assets/products/android-fold.svg"]'::jsonb, true, 'RS-0006', 0, '{"type":"Smartphone","discount":0,"colors":[],"options":[{"name":"Storage","values":["256 GB","512 GB"]}],"available":true,"body":"","battery":99,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android"],"image":"assets/products/android-fold.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1011', 'android-fold', null, null, '256 GB', 0, 4) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1012', 'android-fold', null, null, '512 GB', 31675, 4) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'android-fold', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('android-note', 'android-note', '{"ar":"Android Note","fr":"Android Note"}'::jsonb, 'Android', 104940, 136740, 3, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"84%","choices":[]}}'::jsonb, '["assets/products/android-note.svg"]'::jsonb, true, 'RS-0007', 0, '{"type":"Smartphone","discount":23,"colors":[],"options":[{"name":"Storage","values":["128 GB"]}],"available":true,"body":"","battery":84,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android"],"image":"assets/products/android-note.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1013', 'android-note', null, null, '128 GB', 0, 3) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'android-note', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('android-budget', 'android-budget', '{"ar":"Android Budget","fr":"Android Budget"}'::jsonb, 'Android', 41340, 51940, 7, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"64 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"87%","choices":[]}}'::jsonb, '["assets/products/android-budget.svg"]'::jsonb, true, 'RS-0008', 0, '{"type":"Smartphone","discount":20,"colors":[],"options":[{"name":"Storage","values":["64 GB"]}],"available":true,"body":"","battery":87,"description":{"ar":"هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء المتجر. يعمل بكفاءة عالية.","fr":"Téléphone d’origine inspecté, nettoyé et testé par les experts Boutique. Il fonctionne parfaitement."},"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android","special-offers"],"image":"assets/products/android-budget.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1014', 'android-budget', null, null, '64 GB', 0, 7) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'android-budget', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'android-budget', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('laptop-business-14', 'laptop-business-14', '{"ar":"Business Laptop 14\"","fr":"Business Laptop 14\""}'::jsonb, 'Computers', 168540, 232140, 5, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/laptop-business-14.svg"]'::jsonb, true, 'RS-0009', 0, '{"type":"Laptop","discount":27,"colors":[],"options":[{"name":"RAM","values":["8 GB","16 GB"]},{"name":"SSD","values":["256 GB","512 GB"]}],"available":true,"body":"","battery":null,"description":{"ar":"حاسوب محمول تم اختباره مكونًا بمكون. يصلح للعمل والدراسة والاستخدام اليومي.","fr":"Ordinateur portable testé composant par composant. Idéal pour le travail, les études et l’usage quotidien."},"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops","special-offers"],"image":"assets/products/laptop-business-14.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1015', 'laptop-business-14', null, null, '8 GB / 256 GB', 0, 5) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1016', 'laptop-business-14', null, null, '8 GB / 512 GB', 20225, 5) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1017', 'laptop-business-14', null, null, '16 GB / 256 GB', 20225, 5) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1018', 'laptop-business-14', null, null, '16 GB / 512 GB', 40450, 5) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'laptop-business-14', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'laptop-business-14', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('laptop-ultrabook-13', 'laptop-ultrabook-13', '{"ar":"Ultrabook 13\"","fr":"Ultrabook 13\""}'::jsonb, 'Computers', 210940, null, 6, 'Good', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"16 GB","choices":["16 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/laptop-ultrabook-13.svg"]'::jsonb, true, 'RS-0010', 0, '{"type":"Laptop","discount":0,"colors":[],"options":[{"name":"RAM","values":["16 GB"]}],"available":true,"body":"","battery":null,"description":{"ar":"حاسوب محمول تم اختباره مكونًا بمكون. يصلح للعمل والدراسة والاستخدام اليومي.","fr":"Ordinateur portable testé composant par composant. Idéal pour le travail, les études et l’usage quotidien."},"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/laptop-ultrabook-13.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1019', 'laptop-ultrabook-13', null, null, '16 GB', 0, 6) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'laptop-ultrabook-13', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('laptop-student-15', 'laptop-student-15', '{"ar":"Student Laptop 15\"","fr":"Student Laptop 15\""}'::jsonb, 'Computers', 104940, 136740, 16, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/laptop-student-15.svg"]'::jsonb, true, 'RS-0011', 0, '{"type":"Laptop","discount":23,"colors":[],"options":[{"name":"RAM","values":["8 GB"]}],"available":true,"body":"","battery":null,"description":{"ar":"حاسوب محمول تم اختباره مكونًا بمكون. يصلح للعمل والدراسة والاستخدام اليومي.","fr":"Ordinateur portable testé composant par composant. Idéal pour le travail, les études et l’usage quotidien."},"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/laptop-student-15.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1020', 'laptop-student-15', null, null, '8 GB', 0, 16) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'laptop-student-15', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('laptop-creator-16', 'laptop-creator-16', '{"ar":"Creator Laptop 16\"","fr":"Creator Laptop 16\""}'::jsonb, 'Computers', 348740, 422940, 13, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Apple Silicon","choices":["Apple Silicon","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"16 GB","choices":["16 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"13.3\"","choices":["13.3\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/laptop-creator-16.svg"]'::jsonb, true, 'RS-0012', 0, '{"type":"Macbook","discount":18,"colors":[],"options":[{"name":"RAM","values":["16 GB","32 GB"]}],"available":true,"body":"","battery":null,"description":{"ar":"MacBook مع macOS مثبت وجاهز للاستخدام. تم فحص البطارية ولوحة المفاتيح والمنافذ بواسطة خبراء المتجر.","fr":"MacBook avec macOS installé et prêt à l’emploi. Batterie, clavier et ports vérifiés par les experts Boutique."},"includes":[{"ar":"جهاز MacBook","fr":"MacBook"},{"ar":"شاحن أصلي","fr":"Chargeur d’origine"},{"ar":"كابل USB-C","fr":"Câble USB-C"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops","macbooks"],"image":"assets/products/laptop-creator-16.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1021', 'laptop-creator-16', null, null, '16 GB', 0, 13) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1022', 'laptop-creator-16', null, null, '32 GB', 41850, 13) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'laptop-creator-16', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('macbooks', 'laptop-creator-16', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('tablet-10', 'tablet-10', '{"ar":"Tablet 10\"","fr":"Tablet 10\""}'::jsonb, 'Tablets', 83740, 104940, 8, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"64 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"10.2\"","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/tablet-10.svg"]'::jsonb, true, 'RS-0013', 0, '{"type":"Tablets","discount":20,"colors":[],"options":[{"name":"Storage","values":["64 GB","256 GB"]}],"available":true,"body":"","battery":null,"description":{"ar":"جهاز لوحي تم فحصه بالكامل، مناسب للقراءة والعمل والترفيه.","fr":"Tablette entièrement vérifiée, idéale pour lire, travailler et se divertir."},"includes":[{"ar":"الجهاز اللوحي","fr":"Tablette"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"الشاحن","fr":"Chargeur"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["tablets"],"image":"assets/products/tablet-10.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1023', 'tablet-10', null, null, '64 GB', 0, 8) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1024', 'tablet-10', null, null, '256 GB', 10050, 8) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('tablets', 'tablet-10', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('smartwatch-s', 'smartwatch-s', '{"ar":"Smartwatch S","fr":"Smartwatch S"}'::jsonb, 'Wear', 51940, 73140, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/smartwatch-s.svg"]'::jsonb, true, 'RS-0014', 0, '{"type":"Watch","discount":29,"colors":[],"options":[{"name":"Size","values":["41 mm","45 mm"]}],"available":true,"body":"","battery":null,"description":{"ar":"جهاز تم فحصه واختباره من طرف خبراء المتجر.","fr":"Appareil inspecté et testé par les experts Boutique."},"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["watches"],"image":"assets/products/smartwatch-s.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1025', 'smartwatch-s', null, null, '41 mm', 0, 9) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1026', 'smartwatch-s', null, null, '45 mm', 6235, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('watches', 'smartwatch-s', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('wireless-earbuds', 'wireless-earbuds', '{"ar":"Wireless Earbuds","fr":"Wireless Earbuds"}'::jsonb, 'Audio', 20140, 30740, 2, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/wireless-earbuds.svg"]'::jsonb, true, 'RS-0015', 0, '{"type":"Audio","discount":34,"colors":[],"options":[{"name":"Color","values":["White","Black"]}],"available":true,"body":"","battery":null,"description":{"ar":"جهاز تم فحصه واختباره من طرف خبراء المتجر.","fr":"Appareil inspecté et testé par les experts Boutique."},"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":true,"collections":["audio","special-offers"],"image":"assets/products/wireless-earbuds.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1027', 'wireless-earbuds', null, 'White', null, 0, 2) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1028', 'wireless-earbuds', null, 'Black', null, 2415, 2) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('audio', 'wireless-earbuds', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'wireless-earbuds', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('headphones-anc', 'headphones-anc', '{"ar":"ANC Headphones","fr":"ANC Headphones"}'::jsonb, 'Audio', 41340, null, 14, 'Good', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/headphones-anc.svg"]'::jsonb, true, 'RS-0016', 0, '{"type":"Audio","discount":0,"colors":[],"options":[{"name":"Color","values":["Black"]}],"available":true,"body":"","battery":null,"description":{"ar":"جهاز تم فحصه واختباره من طرف خبراء المتجر.","fr":"Appareil inspecté et testé par les experts Boutique."},"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["audio"],"image":"assets/products/headphones-anc.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1029', 'headphones-anc', null, 'Black', null, 0, 14) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('audio', 'headphones-anc', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('fast-charger-65w', 'fast-charger-65w', '{"ar":"Fast Charger 65 W","fr":"Fast Charger 65 W"}'::jsonb, 'Power', 9540, 12720, 13, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/fast-charger-65w.svg"]'::jsonb, true, 'RS-0017', 0, '{"type":"Charger","discount":25,"colors":[],"options":[{"name":"Plug","values":["EU"]}],"available":true,"body":"","battery":null,"description":{"ar":"جهاز تم فحصه واختباره من طرف خبراء المتجر.","fr":"Appareil inspecté et testé par les experts Boutique."},"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["chargers"],"image":"assets/products/fast-charger-65w.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1030', 'fast-charger-65w', null, null, 'EU', 0, 13) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('chargers', 'fast-charger-65w', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('power-bank-20000', 'power-bank-20000', '{"ar":"Power Bank 20 000 mAh","fr":"Power Bank 20 000 mAh"}'::jsonb, 'Power', 15900, null, 6, 'Good', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/power-bank-20000.svg"]'::jsonb, true, 'RS-0018', 0, '{"type":"Charger","discount":0,"colors":[],"options":[{"name":"Color","values":["Black"]}],"available":true,"body":"","battery":null,"description":{"ar":"جهاز تم فحصه واختباره من طرف خبراء المتجر.","fr":"Appareil inspecté et testé par les experts Boutique."},"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["chargers"],"image":"assets/products/power-bank-20000.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1031', 'power-bank-20000', null, 'Black', null, 0, 6) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('chargers', 'power-bank-20000', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('game-controller', 'game-controller', '{"ar":"Game Controller","fr":"Game Controller"}'::jsonb, 'Play', 25440, 30740, 5, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/game-controller.svg"]'::jsonb, true, 'RS-0019', 0, '{"type":"Gaming","discount":17,"colors":[],"options":[{"name":"Color","values":["Black","White"]}],"available":true,"body":"","battery":null,"description":{"ar":"جهاز تم فحصه واختباره من طرف خبراء المتجر.","fr":"Appareil inspecté et testé par les experts Boutique."},"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["gaming"],"image":"assets/products/game-controller.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1032', 'game-controller', null, 'Black', null, 0, 5) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1033', 'game-controller', null, 'White', null, 3055, 5) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('gaming', 'game-controller', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('clear-case', 'clear-case', '{"ar":"Clear Case","fr":"Clear Case"}'::jsonb, 'Access', 3180, null, 16, 'Good', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/clear-case.svg"]'::jsonb, true, 'RS-0020', 0, '{"type":"Accessories","discount":0,"colors":[],"options":[{"name":"Model","values":["Pro","Lite","Max"]}],"available":true,"body":"","battery":null,"description":{"ar":"ملحق أصلي تم فحصه لضمان التوافق والجودة.","fr":"Accessoire d’origine contrôlé pour garantir compatibilité et qualité."},"includes":[{"ar":"الملحق","fr":"Accessoire"},{"ar":"دليل الاستخدام","fr":"Guide d’utilisation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["accessories"],"image":"assets/products/clear-case.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1034', 'clear-case', null, null, 'Pro', 0, 16) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1035', 'clear-case', null, null, 'Lite', 380, 16) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1036', 'clear-case', null, null, 'Max', 765, 16) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('accessories', 'clear-case', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('screen-protector', 'screen-protector', '{"ar":"Tempered Glass","fr":"Tempered Glass"}'::jsonb, 'Access', 2650, 4240, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/screen-protector.svg"]'::jsonb, true, 'RS-0021', 0, '{"type":"Accessories","discount":38,"colors":[],"options":[{"name":"Model","values":["Pro","Lite"]}],"available":true,"body":"","battery":null,"description":{"ar":"ملحق أصلي تم فحصه لضمان التوافق والجودة.","fr":"Accessoire d’origine contrôlé pour garantir compatibilité et qualité."},"includes":[{"ar":"الملحق","fr":"Accessoire"},{"ar":"دليل الاستخدام","fr":"Guide d’utilisation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["accessories","special-offers"],"image":"assets/products/screen-protector.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1037', 'screen-protector', null, null, 'Pro', 0, 9) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1038', 'screen-protector', null, null, 'Lite', 320, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('accessories', 'screen-protector', 0) on conflict do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'screen-protector', 1) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-phone-plus', 'demo-phone-plus', '{"ar":"Demo Phone Plus","fr":"Demo Phone Plus"}'::jsonb, 'Mobile', 90100, 118720, 14, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"87%","choices":[]}}'::jsonb, '["assets/products/demo-phone-plus.svg"]'::jsonb, true, 'RS-0022', 0, '{"type":"Smartphone","discount":24,"colors":[{"name":"Black","hex":"#111827"}],"options":[{"name":"Storage","values":["128 GB"]}],"available":true,"body":"","description":{"ar":"هاتف تجريبي كامل الحقول: شاشة واضحة، بطارية تدوم، وكاميرا مناسبة للاستخدام اليومي في نواكشوط.","fr":"Téléphone démo complet : écran lisible, batterie durable, caméra pour un usage quotidien à Nouakchott."},"battery":87,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{"Black":"assets/products/demo-phone-plus.svg"},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones"],"image":"assets/products/demo-phone-plus.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1039', 'demo-phone-plus', null, null, '128 GB', 0, 14) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'demo-phone-plus', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-laptop-office', 'demo-laptop-office', '{"ar":"Demo Office Laptop","fr":"Demo Office Laptop"}'::jsonb, 'Computers', 153700, 200340, 8, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-laptop-office.svg"]'::jsonb, true, 'RS-0023', 0, '{"type":"Laptop","discount":23,"colors":[],"options":[{"name":"RAM","values":["8 GB","16 GB"]}],"available":true,"body":"","description":{"ar":"حاسوب محمول للعمل والدراسة، خفيف ومفحوص، مع لوحة مفاتيح مريحة وأداء ثابت.","fr":"Portable pour le travail et les études, léger et contrôlé, clavier confortable et performances stables."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/demo-laptop-office.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1040', 'demo-laptop-office', null, null, '8 GB', 0, 8) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1041', 'demo-laptop-office', null, null, '16 GB', 18445, 8) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'demo-laptop-office', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-earbuds-pro', 'demo-earbuds-pro', '{"ar":"Demo Earbuds Pro","fr":"Demo Earbuds Pro"}'::jsonb, 'Audio', 23320, 30740, 22, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-earbuds-pro.svg"]'::jsonb, true, 'RS-0024', 0, '{"type":"Audio","discount":24,"colors":[{"name":"White","hex":"#f8fafc"},{"name":"Black","hex":"#111827"}],"options":[{"name":"Color","values":["White","Black"]}],"available":true,"body":"","description":{"ar":"سماعات لاسلكية تجريبية بعزل جيد للضجيج وشحن سريع، مناسبة للتنقل.","fr":"Écouteurs sans fil démo, isolation correcte et charge rapide, pensés pour les déplacements."},"battery":null,"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{"White":"assets/products/demo-earbuds-pro.svg","Black":"assets/products/demo-earbuds-pro.svg"},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["audio"],"image":"assets/products/demo-earbuds-pro.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1042', 'demo-earbuds-pro', null, 'White', null, 0, 22) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1043', 'demo-earbuds-pro', null, 'Black', null, 2800, 22) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('audio', 'demo-earbuds-pro', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-watch-sport', 'demo-watch-sport', '{"ar":"Demo Sport Watch","fr":"Demo Sport Watch"}'::jsonb, 'Wear', 40280, 51940, 11, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"—","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"—","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-watch-sport.svg"]'::jsonb, true, 'RS-0025', 0, '{"type":"Watch","discount":22,"colors":[],"options":[{"name":"Size","values":["41 mm","45 mm"]}],"available":true,"body":"","description":{"ar":"ساعة رياضية تجريبية لتتبع النشاط والإشعارات، بشاشة واضحة وبطارية كافية لأسبوع الاستخدام.","fr":"Montre sport démo pour l’activité et les notifications, écran lisible et autonomie pour une semaine."},"battery":null,"includes":[{"ar":"الجهاز","fr":"Appareil"},{"ar":"الكابل","fr":"Câble"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["watches"],"image":"assets/products/demo-watch-sport.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1044', 'demo-watch-sport', null, null, '41 mm', 0, 11) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1045', 'demo-watch-sport', null, null, '45 mm', 4835, 11) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('watches', 'demo-watch-sport', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-tablet-pro', 'demo-tablet-pro', '{"ar":"Demo Tablet Pro","fr":"Demo Tablet Pro"}'::jsonb, 'Tablets', 97520, 126140, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"—","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"—","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"10.2\"","choices":[]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-tablet-pro.svg"]'::jsonb, true, 'RS-0026', 0, '{"type":"Tablets","discount":23,"colors":[],"options":[{"name":"Storage","values":["128 GB"]}],"available":true,"body":"","description":{"ar":"جهاز لوحي تجريبي للقراءة والعمل والترفيه، شاشة عشر بوصات وتقسيم مريح للتطبيقات.","fr":"Tablette démo pour lire, travailler et se divertir, écran 10 pouces et usage confortable des apps."},"battery":null,"includes":[{"ar":"الجهاز اللوحي","fr":"Tablette"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"الشاحن","fr":"Chargeur"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["tablets"],"image":"assets/products/demo-tablet-pro.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1046', 'demo-tablet-pro', null, null, '128 GB', 0, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('tablets', 'demo-tablet-pro', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-offer-1', 'demo-offer-1', '{"ar":"عرض 1","fr":"عرض 1"}'::jsonb, 'Offers', 55650, 74730, 7, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"90%","choices":[]}}'::jsonb, '["assets/products/demo-offer-1.svg"]'::jsonb, true, 'RS-0027', 0, '{"type":"Smartphone","discount":26,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"عرض 1: جهاز تجريبي كامل الحقول: اسم وسعر ووصف عربي وصورة ومخزون، للاستخدام في العرض فقط.","fr":"Offre 1: Produit démo complet : nom, prix, description arabe, image et stock — à remplacer."},"battery":90,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["special-offers"],"image":"assets/products/demo-offer-1.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1047', 'demo-offer-1', null, null, 'Excellent', 0, 7) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'demo-offer-1', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-offer-2', 'demo-offer-2', '{"ar":"عرض 2","fr":"عرض 2"}'::jsonb, 'Offers', 59360, 78440, 8, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"91%","choices":[]}}'::jsonb, '["assets/products/demo-offer-2.svg"]'::jsonb, true, 'RS-0028', 0, '{"type":"Smartphone","discount":24,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"عرض 2: منتج تجريبي مفحوص، مناسب للتجربة في نواكشوط، مع وصف عربي واضح ومخزون محدد.","fr":"Offre 2: Article de démonstration contrôlé, pour Nouakchott, avec stock et visuel libre de droits."},"battery":91,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["special-offers"],"image":"assets/products/demo-offer-2.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1048', 'demo-offer-2', null, null, 'Excellent', 0, 8) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'demo-offer-2', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-offer-3', 'demo-offer-3', '{"ar":"عرض 3","fr":"عرض 3"}'::jsonb, 'Offers', 63070, 82150, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-offer-3.svg"]'::jsonb, true, 'RS-0029', 0, '{"type":"Smartphone","discount":23,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"عرض 3: عينة كتالوج بدون علامات تجارية محمية: أداء يومي وسعر بالأوقية وصورة بديلة.","fr":"Offre 3: Entrée catalogue sans marque protégée, prix en ouguiya et image SVG."},"battery":92,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["special-offers"],"image":"assets/products/demo-offer-3.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1049', 'demo-offer-3', null, null, 'Excellent', 0, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'demo-offer-3', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-offer-4', 'demo-offer-4', '{"ar":"عرض 4","fr":"عرض 4"}'::jsonb, 'Offers', 66780, 85860, 10, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"93%","choices":[]}}'::jsonb, '["assets/products/demo-offer-4.svg"]'::jsonb, true, 'RS-0030', 0, '{"type":"Smartphone","discount":22,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"عرض 4: جهاز عرض للوحة التحكم والمتجر، يُستبدل لاحقاً بمنتجك الحقيقي من لوحة التحكم.","fr":"Offre 4: Échantillon pour le tableau de bord et la boutique, à remplacer par vos vrais produits."},"battery":93,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["special-offers"],"image":"assets/products/demo-offer-4.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1050', 'demo-offer-4', null, null, 'Excellent', 0, 10) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'demo-offer-4', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-offer-5', 'demo-offer-5', '{"ar":"عرض 5","fr":"عرض 5"}'::jsonb, 'Offers', 70490, 89570, 11, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"94%","choices":[]}}'::jsonb, '["assets/products/demo-offer-5.svg"]'::jsonb, true, 'RS-0031', 0, '{"type":"Smartphone","discount":21,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"عرض 5: وحدة تجريبية للتأكد من فلترة الفئة والسلة والطلب، مع مخزون وصورة SVG حرة.","fr":"Offre 5: Unité de test pour le filtre catégorie, le panier et la commande."},"battery":94,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["special-offers"],"image":"assets/products/demo-offer-5.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1051', 'demo-offer-5', null, null, 'Excellent', 0, 11) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('special-offers', 'demo-offer-5', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-phone-1', 'demo-phone-1', '{"ar":"هاتف 1","fr":"هاتف 1"}'::jsonb, 'Mobile', 80030, 99110, 7, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-phone-1.svg"]'::jsonb, true, 'RS-0032', 0, '{"type":"Smartphone","discount":19,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"هاتف 1: جهاز تجريبي كامل الحقول: اسم وسعر ووصف عربي وصورة ومخزون، للاستخدام في العرض فقط.","fr":"Téléphone 1: Produit démo complet : nom, prix, description arabe, image et stock — à remplacer."},"battery":92,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones"],"image":"assets/products/demo-phone-1.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1052', 'demo-phone-1', null, null, 'Excellent', 0, 7) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'demo-phone-1', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-phone-2', 'demo-phone-2', '{"ar":"هاتف 2","fr":"هاتف 2"}'::jsonb, 'Mobile', 83740, 102820, 8, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"93%","choices":[]}}'::jsonb, '["assets/products/demo-phone-2.svg"]'::jsonb, true, 'RS-0033', 0, '{"type":"Smartphone","discount":19,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"هاتف 2: منتج تجريبي مفحوص، مناسب للتجربة في نواكشوط، مع وصف عربي واضح ومخزون محدد.","fr":"Téléphone 2: Article de démonstration contrôlé, pour Nouakchott, avec stock et visuel libre de droits."},"battery":93,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones"],"image":"assets/products/demo-phone-2.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1053', 'demo-phone-2', null, null, 'Excellent', 0, 8) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'demo-phone-2', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-phone-3', 'demo-phone-3', '{"ar":"هاتف 3","fr":"هاتف 3"}'::jsonb, 'Mobile', 87450, 106530, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"94%","choices":[]}}'::jsonb, '["assets/products/demo-phone-3.svg"]'::jsonb, true, 'RS-0034', 0, '{"type":"Smartphone","discount":18,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"هاتف 3: عينة كتالوج بدون علامات تجارية محمية: أداء يومي وسعر بالأوقية وصورة بديلة.","fr":"Téléphone 3: Entrée catalogue sans marque protégée, prix en ouguiya et image SVG."},"battery":94,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones"],"image":"assets/products/demo-phone-3.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1054', 'demo-phone-3', null, null, 'Excellent', 0, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'demo-phone-3', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-phone-4', 'demo-phone-4', '{"ar":"هاتف 4","fr":"هاتف 4"}'::jsonb, 'Mobile', 91160, 110240, 10, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"95%","choices":[]}}'::jsonb, '["assets/products/demo-phone-4.svg"]'::jsonb, true, 'RS-0035', 0, '{"type":"Smartphone","discount":17,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"هاتف 4: جهاز عرض للوحة التحكم والمتجر، يُستبدل لاحقاً بمنتجك الحقيقي من لوحة التحكم.","fr":"Téléphone 4: Échantillon pour le tableau de bord et la boutique, à remplacer par vos vrais produits."},"battery":95,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones"],"image":"assets/products/demo-phone-4.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1055', 'demo-phone-4', null, null, 'Excellent', 0, 10) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'demo-phone-4', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-phone-5', 'demo-phone-5', '{"ar":"هاتف 5","fr":"هاتف 5"}'::jsonb, 'Mobile', 94870, 113950, 11, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"96%","choices":[]}}'::jsonb, '["assets/products/demo-phone-5.svg"]'::jsonb, true, 'RS-0036', 0, '{"type":"Smartphone","discount":17,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"هاتف 5: وحدة تجريبية للتأكد من فلترة الفئة والسلة والطلب، مع مخزون وصورة SVG حرة.","fr":"Téléphone 5: Unité de test pour le filtre catégorie, le panier et la commande."},"battery":96,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["phones"],"image":"assets/products/demo-phone-5.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1056', 'demo-phone-5', null, null, 'Excellent', 0, 11) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('phones', 'demo-phone-5', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-android-1', 'demo-android-1', '{"ar":"أندرويد 1","fr":"أندرويد 1"}'::jsonb, 'Android', 75790, 94870, 7, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"93%","choices":[]}}'::jsonb, '["assets/products/demo-android-1.svg"]'::jsonb, true, 'RS-0037', 0, '{"type":"Smartphone","discount":20,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"أندرويد 1: جهاز تجريبي كامل الحقول: اسم وسعر ووصف عربي وصورة ومخزون، للاستخدام في العرض فقط.","fr":"Android 1: Produit démo complet : nom, prix, description arabe, image et stock — à remplacer."},"battery":93,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android"],"image":"assets/products/demo-android-1.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1057', 'demo-android-1', null, null, 'Excellent', 0, 7) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'demo-android-1', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-android-2', 'demo-android-2', '{"ar":"أندرويد 2","fr":"أندرويد 2"}'::jsonb, 'Android', 79500, 98580, 8, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"94%","choices":[]}}'::jsonb, '["assets/products/demo-android-2.svg"]'::jsonb, true, 'RS-0038', 0, '{"type":"Smartphone","discount":19,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"أندرويد 2: منتج تجريبي مفحوص، مناسب للتجربة في نواكشوط، مع وصف عربي واضح ومخزون محدد.","fr":"Android 2: Article de démonstration contrôlé, pour Nouakchott, avec stock et visuel libre de droits."},"battery":94,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android"],"image":"assets/products/demo-android-2.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1058', 'demo-android-2', null, null, 'Excellent', 0, 8) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'demo-android-2', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-android-3', 'demo-android-3', '{"ar":"أندرويد 3","fr":"أندرويد 3"}'::jsonb, 'Android', 83210, 102290, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"95%","choices":[]}}'::jsonb, '["assets/products/demo-android-3.svg"]'::jsonb, true, 'RS-0039', 0, '{"type":"Smartphone","discount":19,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"أندرويد 3: عينة كتالوج بدون علامات تجارية محمية: أداء يومي وسعر بالأوقية وصورة بديلة.","fr":"Android 3: Entrée catalogue sans marque protégée, prix en ouguiya et image SVG."},"battery":95,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android"],"image":"assets/products/demo-android-3.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1059', 'demo-android-3', null, null, 'Excellent', 0, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'demo-android-3', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-android-4', 'demo-android-4', '{"ar":"أندرويد 4","fr":"أندرويد 4"}'::jsonb, 'Android', 86920, 106000, 10, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"96%","choices":[]}}'::jsonb, '["assets/products/demo-android-4.svg"]'::jsonb, true, 'RS-0040', 0, '{"type":"Smartphone","discount":18,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"أندرويد 4: جهاز عرض للوحة التحكم والمتجر، يُستبدل لاحقاً بمنتجك الحقيقي من لوحة التحكم.","fr":"Android 4: Échantillon pour le tableau de bord et la boutique, à remplacer par vos vrais produits."},"battery":96,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android"],"image":"assets/products/demo-android-4.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1060', 'demo-android-4', null, null, 'Excellent', 0, 10) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'demo-android-4', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-android-5', 'demo-android-5', '{"ar":"أندرويد 5","fr":"أندرويد 5"}'::jsonb, 'Android', 90630, 109710, 11, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"SoC","choices":[]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"6 GB","choices":[]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"128 GB","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"6.1\"","choices":["5.8\"","6.1\"","6.7\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":null,"choices":[]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"97%","choices":[]}}'::jsonb, '["assets/products/demo-android-5.svg"]'::jsonb, true, 'RS-0041', 0, '{"type":"Smartphone","discount":17,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"أندرويد 5: وحدة تجريبية للتأكد من فلترة الفئة والسلة والطلب، مع مخزون وصورة SVG حرة.","fr":"Android 5: Unité de test pour le filtre catégorie, le panier et la commande."},"battery":97,"includes":[{"ar":"الهاتف","fr":"Téléphone"},{"ar":"كابل الشحن","fr":"Câble de charge"},{"ar":"أداة إخراج الشريحة","fr":"Outil SIM"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["android"],"image":"assets/products/demo-android-5.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1061', 'demo-android-5', null, null, 'Excellent', 0, 11) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('android', 'demo-android-5', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-creator-1', 'demo-creator-1', '{"ar":"حاسوب مبدع 1","fr":"حاسوب مبدع 1"}'::jsonb, 'Computers', 171190, 190270, 7, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-creator-1.svg"]'::jsonb, true, 'RS-0042', 0, '{"type":"Laptop","discount":10,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب مبدع 1: جهاز تجريبي كامل الحقول: اسم وسعر ووصف عربي وصورة ومخزون، للاستخدام في العرض فقط.","fr":"Portable créatif 1: Produit démo complet : nom, prix, description arabe, image et stock — à remplacer."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["macbooks"],"image":"assets/products/demo-creator-1.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1062', 'demo-creator-1', null, null, 'Excellent', 0, 7) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('macbooks', 'demo-creator-1', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-creator-2', 'demo-creator-2', '{"ar":"حاسوب مبدع 2","fr":"حاسوب مبدع 2"}'::jsonb, 'Computers', 174900, 193980, 8, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-creator-2.svg"]'::jsonb, true, 'RS-0043', 0, '{"type":"Laptop","discount":10,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب مبدع 2: منتج تجريبي مفحوص، مناسب للتجربة في نواكشوط، مع وصف عربي واضح ومخزون محدد.","fr":"Portable créatif 2: Article de démonstration contrôlé, pour Nouakchott, avec stock et visuel libre de droits."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["macbooks"],"image":"assets/products/demo-creator-2.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1063', 'demo-creator-2', null, null, 'Excellent', 0, 8) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('macbooks', 'demo-creator-2', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-creator-3', 'demo-creator-3', '{"ar":"حاسوب مبدع 3","fr":"حاسوب مبدع 3"}'::jsonb, 'Computers', 178610, 197690, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-creator-3.svg"]'::jsonb, true, 'RS-0044', 0, '{"type":"Laptop","discount":10,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب مبدع 3: عينة كتالوج بدون علامات تجارية محمية: أداء يومي وسعر بالأوقية وصورة بديلة.","fr":"Portable créatif 3: Entrée catalogue sans marque protégée, prix en ouguiya et image SVG."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["macbooks"],"image":"assets/products/demo-creator-3.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1064', 'demo-creator-3', null, null, 'Excellent', 0, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('macbooks', 'demo-creator-3', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-creator-4', 'demo-creator-4', '{"ar":"حاسوب مبدع 4","fr":"حاسوب مبدع 4"}'::jsonb, 'Computers', 182320, 201400, 10, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-creator-4.svg"]'::jsonb, true, 'RS-0045', 0, '{"type":"Laptop","discount":9,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب مبدع 4: جهاز عرض للوحة التحكم والمتجر، يُستبدل لاحقاً بمنتجك الحقيقي من لوحة التحكم.","fr":"Portable créatif 4: Échantillon pour le tableau de bord et la boutique, à remplacer par vos vrais produits."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["macbooks"],"image":"assets/products/demo-creator-4.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1065', 'demo-creator-4', null, null, 'Excellent', 0, 10) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('macbooks', 'demo-creator-4', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-creator-5', 'demo-creator-5', '{"ar":"حاسوب مبدع 5","fr":"حاسوب مبدع 5"}'::jsonb, 'Computers', 186030, 205110, 11, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-creator-5.svg"]'::jsonb, true, 'RS-0046', 0, '{"type":"Laptop","discount":9,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب مبدع 5: وحدة تجريبية للتأكد من فلترة الفئة والسلة والطلب، مع مخزون وصورة SVG حرة.","fr":"Portable créatif 5: Unité de test pour le filtre catégorie, le panier et la commande."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["macbooks"],"image":"assets/products/demo-creator-5.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1066', 'demo-creator-5', null, null, 'Excellent', 0, 11) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('macbooks', 'demo-creator-5', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-laptop-1', 'demo-laptop-1', '{"ar":"حاسوب محمول 1","fr":"حاسوب محمول 1"}'::jsonb, 'Computers', 122430, 141510, 7, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-laptop-1.svg"]'::jsonb, true, 'RS-0047', 0, '{"type":"Laptop","discount":13,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب محمول 1: جهاز تجريبي كامل الحقول: اسم وسعر ووصف عربي وصورة ومخزون، للاستخدام في العرض فقط.","fr":"Ordinateur portable 1: Produit démo complet : nom, prix, description arabe, image et stock — à remplacer."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/demo-laptop-1.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1067', 'demo-laptop-1', null, null, 'Excellent', 0, 7) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'demo-laptop-1', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-laptop-2', 'demo-laptop-2', '{"ar":"حاسوب محمول 2","fr":"حاسوب محمول 2"}'::jsonb, 'Computers', 126140, 145220, 8, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-laptop-2.svg"]'::jsonb, true, 'RS-0048', 0, '{"type":"Laptop","discount":13,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب محمول 2: منتج تجريبي مفحوص، مناسب للتجربة في نواكشوط، مع وصف عربي واضح ومخزون محدد.","fr":"Ordinateur portable 2: Article de démonstration contrôlé, pour Nouakchott, avec stock et visuel libre de droits."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/demo-laptop-2.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1068', 'demo-laptop-2', null, null, 'Excellent', 0, 8) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'demo-laptop-2', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-laptop-3', 'demo-laptop-3', '{"ar":"حاسوب محمول 3","fr":"حاسوب محمول 3"}'::jsonb, 'Computers', 129850, 148930, 9, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-laptop-3.svg"]'::jsonb, true, 'RS-0049', 0, '{"type":"Laptop","discount":13,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب محمول 3: عينة كتالوج بدون علامات تجارية محمية: أداء يومي وسعر بالأوقية وصورة بديلة.","fr":"Ordinateur portable 3: Entrée catalogue sans marque protégée, prix en ouguiya et image SVG."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/demo-laptop-3.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1069', 'demo-laptop-3', null, null, 'Excellent', 0, 9) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'demo-laptop-3', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-laptop-4', 'demo-laptop-4', '{"ar":"حاسوب محمول 4","fr":"حاسوب محمول 4"}'::jsonb, 'Computers', 133560, 152640, 10, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-laptop-4.svg"]'::jsonb, true, 'RS-0050', 0, '{"type":"Laptop","discount":13,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب محمول 4: جهاز عرض للوحة التحكم والمتجر، يُستبدل لاحقاً بمنتجك الحقيقي من لوحة التحكم.","fr":"Ordinateur portable 4: Échantillon pour le tableau de bord et la boutique, à remplacer par vos vrais produits."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/demo-laptop-4.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1070', 'demo-laptop-4', null, null, 'Excellent', 0, 10) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'demo-laptop-4', 0) on conflict do nothing;
insert into public.restore_products (id, handle, title, brand, price, compare_at, stock, condition, specs, images, active, sku, sort_order, extra) values ('demo-laptop-5', 'demo-laptop-5', '{"ar":"حاسوب محمول 5","fr":"حاسوب محمول 5"}'::jsonb, 'Computers', 137270, 156350, 11, 'Excellent', '{"cpu":{"label":{"ar":"المعالج","fr":"Processeur"},"value":"Intel Core i5","choices":["Intel Core i5","Intel Core i7","Intel Core i5","Apple M1","Apple M2"]},"ram":{"label":{"ar":"الذاكرة","fr":"Mémoire RAM"},"value":"8 GB","choices":["8 GB","8 GB","16 GB","32 GB"]},"storage":{"label":{"ar":"التخزين","fr":"Stockage"},"value":"256 GB SSD","choices":[]},"screen":{"label":{"ar":"حجم الشاشة","fr":"Taille d’écran"},"value":"14\"","choices":["14\"","13.3\"","14\"","15.6\"","16\""]},"keyboard":{"label":{"ar":"لوحة المفاتيح","fr":"Clavier"},"value":{"ar":"فرنسي AZERTY","fr":"Français AZERTY"},"choices":["Français AZERTY","QWERTY (US)","Arabe / Anglais"]},"condition":{"label":{"ar":"الحالة","fr":"État"},"value":"Excellent","choices":[]},"battery":{"label":{"ar":"صحة البطارية","fr":"Santé de la batterie"},"value":"92%","choices":[]}}'::jsonb, '["assets/products/demo-laptop-5.svg"]'::jsonb, true, 'RS-0051', 0, '{"type":"Laptop","discount":12,"colors":[],"options":[{"name":"Condition","values":["Excellent"]}],"available":true,"body":"","description":{"ar":"حاسوب محمول 5: وحدة تجريبية للتأكد من فلترة الفئة والسلة والطلب، مع مخزون وصورة SVG حرة.","fr":"Ordinateur portable 5: Unité de test pour le filtre catégorie, le panier et la commande."},"battery":null,"includes":[{"ar":"الحاسوب المحمول","fr":"Ordinateur portable"},{"ar":"الشاحن","fr":"Chargeur"},{"ar":"كابل الطاقة","fr":"Câble d’alimentation"}],"colorImages":{},"colorRemote":{},"warrantyMonths":12,"lowStock":false,"collections":["laptops"],"image":"assets/products/demo-laptop-5.svg"}'::jsonb) on conflict (id) do nothing;
insert into public.restore_product_variants (id, product_id, sku, color, storage, price_delta, stock) values ('1071', 'demo-laptop-5', null, null, 'Excellent', 0, 11) on conflict (id) do nothing;
insert into public.restore_collection_products (collection_id, product_id, sort_order) values ('laptops', 'demo-laptop-5', 0) on conflict do nothing;
insert into public.restore_coupons (code, type, value, min_total, expires_at, usage_limit, active, extra) values ('WELCOME10', 'percent', 10, 0, null, null, true, '{"id":"c1"}'::jsonb) on conflict (code) do nothing;
insert into public.restore_coupons (code, type, value, min_total, expires_at, usage_limit, active, extra) values ('NOUAKCHOTT5', 'percent', 5, 10000, null, null, true, '{"id":"c2"}'::jsonb) on conflict (code) do nothing;
update public.restore_catalog_meta set version = version + 1, updated_at = now() where id = 'main';
commit;
-- seed summary: 51 products, 71 variants, 11 collections, 2 coupons
