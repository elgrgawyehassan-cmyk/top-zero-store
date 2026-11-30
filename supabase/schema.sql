-- TOP ZERO store: full database schema (Supabase / PostgreSQL)
-- Run once in Supabase > SQL Editor. Safe to re-run (uses IF NOT EXISTS / OR REPLACE where possible).

create extension if not exists pgcrypto;

-- ============ ROLES ============
create table if not exists staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null check (role in ('owner','manager','inventory','orders','content')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function has_role(variadic roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff s where s.user_id = auth.uid() and s.active
                 and (s.role = 'owner' or s.role = any(roles)));
$$;
create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from staff s where s.user_id = auth.uid() and s.active);
$$;
create or replace function my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from staff where user_id = auth.uid() and active;
$$;

-- First logged-in user can claim the owner role, only while no staff exists.
create or replace function claim_owner() returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'login_required'; end if;
  if exists (select 1 from staff) then raise exception 'owner_already_exists'; end if;
  insert into staff(user_id, email, role) values (auth.uid(), (select email from auth.users where id = auth.uid()), 'owner');
  return 'owner';
end $$;

-- ============ AUDIT LOG ============
create table if not exists audit_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  actor uuid,
  actor_email text,
  source text not null default 'panel',      -- panel | ai | system
  action text not null,                       -- e.g. products.update
  entity text,
  entity_id text,
  details jsonb
);
create index if not exists audit_log_at on audit_log(at desc);

create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare rid text; d jsonb;
begin
  if tg_op = 'DELETE' then rid := (to_jsonb(old)->>'id'); d := jsonb_build_object('old', to_jsonb(old));
  elsif tg_op = 'INSERT' then rid := (to_jsonb(new)->>'id'); d := jsonb_build_object('new', to_jsonb(new));
  else rid := (to_jsonb(new)->>'id'); d := jsonb_build_object('old', to_jsonb(old), 'new', to_jsonb(new)); end if;
  if rid is null then rid := coalesce(to_jsonb(new)->>'key', to_jsonb(new)->>'user_id', to_jsonb(new)->>'governorate'); end if;
  insert into audit_log(actor, actor_email, source, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()),
          coalesce(nullif(current_setting('tz.source', true), ''), 'panel'),
          tg_table_name || '.' || lower(tg_op), tg_table_name, rid, d);
  return coalesce(new, old);
end $$;

-- ============ CATALOG ============
create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references categories(id) on delete set null,
  slug text unique not null,
  name_ar text not null, name_en text not null,
  image_url text,
  sort int not null default 0,
  active boolean not null default true
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  sku text unique,
  name_ar text not null, name_en text not null,
  desc_ar text, desc_en text,
  features_ar text, features_en text,        -- one feature per line
  category_id uuid references categories(id) on delete set null,
  price numeric(12,2) not null check (price >= 0),
  old_price numeric(12,2) check (old_price is null or old_price >= 0),
  status text not null default 'draft' check (status in ('draft','active','out_of_stock','hidden','archived')),
  badges text[] not null default '{}',        -- new, sale, best_seller
  featured boolean not null default false,
  sold_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists products_cat on products(category_id);
create index if not exists products_status on products(status);

create table if not exists product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  url text not null,
  is_main boolean not null default false,
  sort int not null default 0
);
create index if not exists product_images_p on product_images(product_id);

create table if not exists product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  color text not null default '-',
  size text not null default '-',
  sku text,
  unique (product_id, color, size)
);

create table if not exists warehouses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  active boolean not null default true,
  priority int not null default 0
);

create table if not exists stock (
  variant_id uuid not null references product_variants(id) on delete cascade,
  warehouse_id uuid not null references warehouses(id) on delete cascade,
  qty int not null default 0 check (qty >= 0),
  primary key (variant_id, warehouse_id)
);

create table if not exists stock_movements (
  id bigserial primary key,
  at timestamptz not null default now(),
  variant_id uuid not null references product_variants(id) on delete cascade,
  warehouse_id uuid not null references warehouses(id),
  qty_before int not null, qty_after int not null, delta int not null,
  reason text not null,                       -- purchase | adjust | sale | return | transfer_in | transfer_out | cancel
  ref text,
  actor uuid
);
create index if not exists stock_movements_v on stock_movements(variant_id, at desc);
create index if not exists stock_movements_ref on stock_movements(ref);

-- Public availability (total across active warehouses). View runs with owner rights on purpose.
create or replace view variant_availability as
  select v.id as variant_id, v.product_id, v.color, v.size,
         coalesce((select sum(s.qty) from stock s join warehouses w on w.id = s.warehouse_id and w.active
                   where s.variant_id = v.id), 0)::int as available
  from product_variants v join products p on p.id = v.product_id and p.status in ('active','out_of_stock');
grant select on variant_availability to anon, authenticated;

-- ============ SETTINGS / SHIPPING ============
create table if not exists settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists shipping_rates (
  governorate text primary key,
  price numeric(10,2) not null check (price >= 0),
  eta_text text,                               -- shown to customer, set by admin only
  active boolean not null default true
);

-- ============ CUSTOMERS ============
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text,
  created_at timestamptz not null default now()
);
create table if not exists addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text, governorate text not null, city text, address text not null, phone text,
  is_default boolean not null default false
);
create table if not exists favourites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  primary key (user_id, product_id)
);
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  rating int not null check (rating between 1 and 5),
  body text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name, phone)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- ============ COUPONS ============
create table if not exists coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  type text not null check (type in ('percentage','fixed','bxgy','free_shipping')),
  value numeric(10,2) not null default 0,       -- percent or amount
  buy_qty int not null default 2, get_qty int not null default 1,   -- for bxgy
  min_order numeric(12,2) not null default 0,
  max_discount numeric(12,2),
  max_uses int, used_count int not null default 0,
  per_customer int,
  scope text not null default 'all' check (scope in ('all','category','product')),
  scope_ids uuid[] not null default '{}',
  customer_ids uuid[] not null default '{}',    -- empty = everyone
  starts_at timestamptz, ends_at timestamptz,
  active boolean not null default true,
  note text,
  created_at timestamptz not null default now()
);

-- ============ ORDERS ============
create sequence if not exists order_no_seq start 5100 minvalue 5100;
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint unique not null default nextval('order_no_seq'),
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null, phone text not null,
  governorate text not null, city text, address text not null, notes text,
  subtotal numeric(12,2) not null, discount numeric(12,2) not null default 0,
  shipping numeric(12,2) not null default 0, total numeric(12,2) not null,
  coupon_code text,
  payment_method text not null default 'cod',
  status text not null default 'pending' check (status in ('pending','confirmed','processing','shipped','delivered','cancelled','returned')),
  stock_deducted boolean not null default false,
  stock_restored boolean not null default false,
  idempotency_key text unique,
  utm jsonb,
  created_at timestamptz not null default now()
);
create index if not exists orders_user on orders(user_id);
create index if not exists orders_phone on orders(phone);
create index if not exists orders_status on orders(status, created_at desc);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  variant_id uuid references product_variants(id) on delete set null,
  name text not null, color text, size text,
  qty int not null check (qty > 0),
  unit_price numeric(12,2) not null
);
create index if not exists order_items_o on order_items(order_id);

create table if not exists order_status_log (
  id bigserial primary key,
  order_id uuid not null references orders(id) on delete cascade,
  from_status text, to_status text not null,
  actor uuid, actor_email text, note text,
  at timestamptz not null default now()
);

-- ============ CHAT / SUPPORT / WHATSAPP / ANALYTICS ============
create table if not exists chat_sessions (
  id uuid primary key default gen_random_uuid(),
  token text not null default encode(gen_random_bytes(16), 'hex'),
  customer_label text,
  taken_over_by uuid references auth.users(id),
  taken_over_at timestamptz,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create table if not exists chat_messages (
  id bigserial primary key,
  session_id uuid not null references chat_sessions(id) on delete cascade,
  role text not null check (role in ('customer','ai','admin')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_s on chat_messages(session_id, id);
create table if not exists support_requests (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references chat_sessions(id) on delete set null,
  name text, phone text, note text,
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now()
);
create table if not exists wa_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  order_id uuid references orders(id) on delete set null,
  phone text, event text, body text,
  mode text not null default 'manual',        -- manual | api
  status text not null default 'opened',      -- opened | sent | failed
  actor uuid
);
create table if not exists events (
  id bigserial primary key,
  at timestamptz not null default now(),
  session_id text, name text not null,
  product_id uuid, order_id uuid, value numeric,
  utm jsonb
);
create index if not exists events_name_at on events(name, at desc);

-- ============ PRICING ENGINE (server side; used by checkout preview and place_order) ============
-- Prices, stock, shipping and coupons are ALWAYS taken from the database, never from the browser.
create or replace function compute_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  it jsonb; v record; lines jsonb := '[]'::jsonb;
  need int; have int; sub numeric := 0; ship numeric := 0; disc numeric := 0;
  c coupons; ccode text := nullif(upper(trim(coalesce(p->>'coupon',''))), '');
  elig numeric := 0; units numeric[] := '{}'; free_units int; i int; ln jsonb; ok boolean;
  uid uuid := auth.uid(); gov text := p->>'governorate'; used int; ph text := regexp_replace(coalesce(p->>'phone',''), '\D', '', 'g');
  coupon_applied text := null;
begin
  if jsonb_typeof(p->'items') <> 'array' or jsonb_array_length(p->'items') = 0 then raise exception 'cart_empty'; end if;
  if jsonb_array_length(p->'items') > 50 then raise exception 'cart_too_large'; end if;

  for it in select * from jsonb_array_elements(p->'items') loop
    need := (it->>'qty')::int;
    if need is null or need < 1 or need > 100 then raise exception 'bad_qty'; end if;
    select pv.id as variant_id, pv.color, pv.size, pr.id as product_id, pr.name_ar, pr.name_en, pr.price, pr.status, pr.category_id
      into v from product_variants pv join products pr on pr.id = pv.product_id
      where pv.id = (it->>'variant_id')::uuid;
    if not found then raise exception 'variant_not_found'; end if;
    if v.status <> 'active' then raise exception 'product_unavailable:%', v.name_en; end if;
    select coalesce(sum(s.qty),0) into have from stock s join warehouses w on w.id = s.warehouse_id and w.active where s.variant_id = v.variant_id;
    need := need + coalesce((select sum((x->>'qty')::int) from jsonb_array_elements(lines) x where x->>'variant_id' = v.variant_id::text), 0);
    if have < need then raise exception 'out_of_stock:%', v.name_en; end if;
    lines := lines || jsonb_build_object('variant_id', v.variant_id, 'product_id', v.product_id, 'category_id', v.category_id,
              'name', v.name_ar, 'name_en', v.name_en, 'color', v.color, 'size', v.size, 'qty', (it->>'qty')::int, 'unit_price', v.price);
    sub := sub + v.price * (it->>'qty')::int;
  end loop;

  select price into ship from shipping_rates where governorate = gov and active;
  if not found then raise exception 'shipping_unavailable'; end if;

  if ccode is not null then
    select * into c from coupons where upper(coupons.code) = ccode;
    if not found or not c.active then raise exception 'coupon_invalid'; end if;
    if c.starts_at is not null and now() < c.starts_at then raise exception 'coupon_not_started'; end if;
    if c.ends_at is not null and now() > c.ends_at then raise exception 'coupon_expired'; end if;
    if c.max_uses is not null and c.used_count >= c.max_uses then raise exception 'coupon_exhausted'; end if;
    if sub < c.min_order then raise exception 'coupon_min_order:%', c.min_order; end if;
    if array_length(c.customer_ids,1) is not null and (uid is null or not (uid = any(c.customer_ids))) then raise exception 'coupon_not_for_you'; end if;
    if c.per_customer is not null then
      select count(*) into used from orders o where upper(o.coupon_code) = ccode and o.status not in ('cancelled')
        and ((uid is not null and o.user_id = uid) or (ph <> '' and regexp_replace(o.phone,'\D','','g') = ph));
      if used >= c.per_customer then raise exception 'coupon_per_customer_limit'; end if;
    end if;
    -- eligible lines
    for ln in select * from jsonb_array_elements(lines) loop
      ok := c.scope = 'all'
         or (c.scope = 'product' and (ln->>'product_id')::uuid = any(c.scope_ids))
         or (c.scope = 'category' and (ln->>'category_id') is not null and (ln->>'category_id')::uuid = any(c.scope_ids));
      if ok then
        elig := elig + (ln->>'unit_price')::numeric * (ln->>'qty')::int;
        for i in 1..(ln->>'qty')::int loop units := units || (ln->>'unit_price')::numeric; end loop;
      end if;
    end loop;
    if elig = 0 then raise exception 'coupon_not_applicable'; end if;
    if c.type = 'percentage' then disc := round(elig * c.value / 100, 2);
    elsif c.type = 'fixed' then disc := least(c.value, elig);
    elsif c.type = 'free_shipping' then ship := 0;
    elsif c.type = 'bxgy' then
      free_units := floor(coalesce(array_length(units,1),0)::numeric / (c.buy_qty + c.get_qty)) * c.get_qty;
      if free_units = 0 then raise exception 'coupon_not_applicable'; end if;
      select coalesce(sum(u),0) into disc from (select u from unnest(units) u order by u asc limit free_units) q;
    end if;
    if c.max_discount is not null then disc := least(disc, c.max_discount); end if;
    disc := least(disc, sub);
    coupon_applied := c.code;
  end if;

  return jsonb_build_object('lines', lines, 'subtotal', sub, 'discount', disc, 'shipping', ship,
                            'total', sub - disc + ship, 'coupon', coupon_applied);
end $$;

create or replace function quote_order(p jsonb) returns jsonb
language sql security definer set search_path = public as $$ select compute_order(p) $$;

-- Atomic order placement: validates, locks stock rows, deducts once, writes order + items + log.
create or replace function place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q jsonb; o orders; ln jsonb; need int; take int; s record; before int; v_key text := nullif(p->>'idempotency_key','');
  v_name text := trim(coalesce(p->>'name','')); v_phone text := trim(coalesce(p->>'phone',''));
begin
  if v_key is not null then
    select * into o from orders where idempotency_key = v_key;
    if found then return jsonb_build_object('order_no', o.order_no, 'total', o.total, 'duplicate', true); end if;
  end if;
  if length(v_name) < 2 then raise exception 'name_required'; end if;
  if v_phone !~ '^\+?[0-9 ]{10,15}$' then raise exception 'phone_invalid'; end if;
  if length(trim(coalesce(p->>'address',''))) < 5 then raise exception 'address_required'; end if;
  q := compute_order(p);
  insert into orders(user_id, customer_name, phone, governorate, city, address, notes, subtotal, discount, shipping, total, coupon_code, idempotency_key, utm, stock_deducted)
  values (auth.uid(), v_name, v_phone, p->>'governorate', p->>'city', trim(p->>'address'), p->>'notes',
          (q->>'subtotal')::numeric, (q->>'discount')::numeric, (q->>'shipping')::numeric, (q->>'total')::numeric,
          q->>'coupon', v_key, p->'utm', true)
  returning * into o;
  for ln in select * from jsonb_array_elements(q->'lines') loop
    insert into order_items(order_id, product_id, variant_id, name, color, size, qty, unit_price)
    values (o.id, (ln->>'product_id')::uuid, (ln->>'variant_id')::uuid, ln->>'name_en', ln->>'color', ln->>'size', (ln->>'qty')::int, (ln->>'unit_price')::numeric);
    need := (ln->>'qty')::int;
    for s in select st.warehouse_id, st.qty from stock st join warehouses w on w.id = st.warehouse_id and w.active
             where st.variant_id = (ln->>'variant_id')::uuid and st.qty > 0 order by w.priority desc, st.qty desc for update of st loop
      exit when need = 0;
      take := least(need, s.qty);
      update stock set qty = qty - take where variant_id = (ln->>'variant_id')::uuid and warehouse_id = s.warehouse_id;
      insert into stock_movements(variant_id, warehouse_id, qty_before, qty_after, delta, reason, ref, actor)
      values ((ln->>'variant_id')::uuid, s.warehouse_id, s.qty, s.qty - take, -take, 'sale', 'order:' || o.id, auth.uid());
      need := need - take;
    end loop;
    if need > 0 then raise exception 'out_of_stock:%', ln->>'name_en'; end if;   -- rolls back the whole order
    update products set sold_count = sold_count + (ln->>'qty')::int where id = (ln->>'product_id')::uuid;
  end loop;
  if q->>'coupon' is not null then update coupons set used_count = used_count + 1 where upper(code) = upper(q->>'coupon'); end if;
  insert into order_status_log(order_id, from_status, to_status, note) values (o.id, null, 'pending', 'order placed');
  insert into events(name, order_id, value, utm) values ('Purchase', o.id, o.total, p->'utm');
  return jsonb_build_object('order_no', o.order_no, 'total', o.total, 'duplicate', false);
end $$;
grant execute on function place_order(jsonb), quote_order(jsonb) to anon, authenticated;

-- Order status change by staff. Cancel/return gives stock back exactly once.
create or replace function set_order_status(p_order uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; m record;
begin
  if not has_role('manager','orders') then raise exception 'forbidden'; end if;
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'order_not_found'; end if;
  if p_status not in ('pending','confirmed','processing','shipped','delivered','cancelled','returned') then raise exception 'bad_status'; end if;
  if o.status = p_status then return; end if;
  if p_status in ('cancelled','returned') and o.stock_deducted and not o.stock_restored then
    for m in select variant_id, warehouse_id, -delta as qty from stock_movements where ref = 'order:' || o.id and reason = 'sale' loop
      update stock set qty = qty + m.qty where variant_id = m.variant_id and warehouse_id = m.warehouse_id;
      insert into stock_movements(variant_id, warehouse_id, qty_before, qty_after, delta, reason, ref, actor)
      select m.variant_id, m.warehouse_id, s.qty - m.qty, s.qty, m.qty, case when p_status = 'returned' then 'return' else 'cancel' end, 'order:' || o.id, auth.uid()
      from stock s where s.variant_id = m.variant_id and s.warehouse_id = m.warehouse_id;
    end loop;
    update orders set stock_restored = true where id = o.id;
    update products pr set sold_count = greatest(0, sold_count - i.qty) from order_items i where i.order_id = o.id and i.product_id = pr.id;
  end if;
  update orders set status = p_status where id = o.id;
  insert into order_status_log(order_id, from_status, to_status, actor, actor_email, note)
  values (o.id, o.status, p_status, auth.uid(), (select email from auth.users where id = auth.uid()), p_note);
  insert into audit_log(actor, actor_email, source, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), coalesce(nullif(current_setting('tz.source', true), ''), 'panel'),
          'orders.status', 'orders', o.id::text, jsonb_build_object('order_no', o.order_no, 'from', o.status, 'to', p_status, 'note', p_note));
end $$;

-- Stock adjust / transfer (inventory + manager)
create or replace function adjust_stock(p_variant uuid, p_warehouse uuid, p_delta int, p_reason text default 'adjust') returns int
language plpgsql security definer set search_path = public as $$
declare cur int; nw int;
begin
  if not has_role('manager','inventory') then raise exception 'forbidden'; end if;
  if p_delta = 0 then raise exception 'zero_delta'; end if;
  insert into stock(variant_id, warehouse_id, qty) values (p_variant, p_warehouse, 0) on conflict do nothing;
  select qty into cur from stock where variant_id = p_variant and warehouse_id = p_warehouse for update;
  nw := cur + p_delta;
  if nw < 0 then raise exception 'negative_stock'; end if;
  update stock set qty = nw where variant_id = p_variant and warehouse_id = p_warehouse;
  insert into stock_movements(variant_id, warehouse_id, qty_before, qty_after, delta, reason, actor) values (p_variant, p_warehouse, cur, nw, p_delta, p_reason, auth.uid());
  insert into audit_log(actor, actor_email, source, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), coalesce(nullif(current_setting('tz.source', true), ''), 'panel'),
          'stock.adjust', 'product_variants', p_variant::text, jsonb_build_object('warehouse', p_warehouse, 'before', cur, 'after', nw, 'reason', p_reason));
  return nw;
end $$;

create or replace function transfer_stock(p_variant uuid, p_from uuid, p_to uuid, p_qty int) returns void
language plpgsql security definer set search_path = public as $$
declare a int; b int; ref text := 'transfer:' || gen_random_uuid();
begin
  if not has_role('manager','inventory') then raise exception 'forbidden'; end if;
  if p_from = p_to or p_qty < 1 then raise exception 'bad_transfer'; end if;
  insert into stock(variant_id, warehouse_id, qty) values (p_variant, p_to, 0) on conflict do nothing;
  select qty into a from stock where variant_id = p_variant and warehouse_id = p_from for update;
  if a is null or a < p_qty then raise exception 'negative_stock'; end if;
  select qty into b from stock where variant_id = p_variant and warehouse_id = p_to for update;
  update stock set qty = qty - p_qty where variant_id = p_variant and warehouse_id = p_from;
  update stock set qty = qty + p_qty where variant_id = p_variant and warehouse_id = p_to;
  insert into stock_movements(variant_id, warehouse_id, qty_before, qty_after, delta, reason, ref, actor) values
    (p_variant, p_from, a, a - p_qty, -p_qty, 'transfer_out', ref, auth.uid()),
    (p_variant, p_to, b, b + p_qty, p_qty, 'transfer_in', ref, auth.uid());
  insert into audit_log(actor, actor_email, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), 'stock.transfer', 'product_variants', p_variant::text, jsonb_build_object('from', p_from, 'to', p_to, 'qty', p_qty));
end $$;

-- Review moderation
create or replace function moderate_review(p_id uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not has_role('manager','content') then raise exception 'forbidden'; end if;
  if p_status not in ('approved','rejected','pending') then raise exception 'bad_status'; end if;
  update reviews set status = p_status where id = p_id;
  insert into audit_log(actor, actor_email, source, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), coalesce(nullif(current_setting('tz.source', true), ''), 'panel'),
          'reviews.' || p_status, 'reviews', p_id::text, '{}'::jsonb);
end $$;

-- Guest-safe order tracking: order number + phone must both match.
create or replace function track_order(p_no bigint, p_phone text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where order_no = p_no
    and right(regexp_replace(phone, '\D', '', 'g'), 9) = right(regexp_replace(coalesce(p_phone,''), '\D', '', 'g'), 9);
  if not found then return null; end if;
  return jsonb_build_object('order_no', o.order_no, 'status', o.status, 'total', o.total, 'created_at', o.created_at,
    'history', (select coalesce(jsonb_agg(jsonb_build_object('status', to_status, 'at', at) order by at), '[]') from order_status_log where order_id = o.id));
end $$;
grant execute on function track_order(bigint, text) to anon, authenticated;

-- Reviews list with author names (approved only)
create or replace function review_stats(p_product uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('avg', coalesce(round(avg(rating)::numeric, 1), 0), 'count', count(*)) from reviews where product_id = p_product and status = 'approved'
$$;
grant execute on function review_stats(uuid) to anon, authenticated;

-- Analytics
create or replace function track_event(p_name text, p_session text, p_product uuid default null, p_value numeric default null, p_utm jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into events(name, session_id, product_id, value, utm)
  select p_name, left(p_session, 60), p_product, p_value, p_utm
  where p_name in ('PageView','ViewContent','Search','AddToCart','InitiateCheckout','BuyNowClick')
$$;
grant execute on function track_event(text, text, uuid, numeric, jsonb) to anon, authenticated;

create or replace function stats_summary(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, p_days)); r jsonb;
begin
  if not has_role('manager','orders','inventory','content') then raise exception 'forbidden'; end if;
  select jsonb_build_object(
    'sales', coalesce((select sum(total) from orders where created_at >= since and status not in ('cancelled','returned')), 0),
    'orders', (select count(*) from orders where created_at >= since),
    'pending', (select count(*) from orders where status = 'pending'),
    'delivered', (select count(*) from orders where created_at >= since and status = 'delivered'),
    'cancelled', (select count(*) from orders where created_at >= since and status in ('cancelled','returned')),
    'customers', (select count(*) from profiles),
    'low_stock', (select coalesce(jsonb_agg(x), '[]') from (select p.name_ar, p.name_en, v.color, v.size, a.available from variant_availability a join product_variants v on v.id = a.variant_id join products p on p.id = a.product_id where a.available <= coalesce((select (value->>'low_stock_threshold')::int from settings where key = 'store'), 3) order by a.available limit 30) x),
    'top_products', (select coalesce(jsonb_agg(x), '[]') from (select i.name, sum(i.qty)::int as qty, sum(i.qty * i.unit_price) as revenue from order_items i join orders o on o.id = i.order_id where o.created_at >= since and o.status not in ('cancelled','returned') group by i.name order by qty desc limit 10) x),
    'daily', (select coalesce(jsonb_agg(x order by x.day), '[]') from (select date_trunc('day', created_at)::date as day, count(*) as orders, sum(total) as sales from orders where created_at >= since and status not in ('cancelled','returned') group by 1) x),
    'funnel', (select coalesce(jsonb_object_agg(name, c), '{}') from (select name, count(*) c from events where at >= since group by name) e),
    'top_viewed', (select coalesce(jsonb_agg(x), '[]') from (select p.name_ar, p.name_en, count(*) views from events e join products p on p.id = e.product_id where e.name = 'ViewContent' and e.at >= since group by 1,2 order by views desc limit 10) x),
    'sources', (select coalesce(jsonb_agg(x), '[]') from (select coalesce(utm->>'utm_source', 'direct') src, count(*) orders from orders where created_at >= since group by 1 order by 2 desc) x)
  ) into r;
  return r;
end $$;

-- ============ TRIGGERS (audit) ============
do $$ declare t text; begin
  foreach t in array array['products','categories','coupons','shipping_rates','staff','settings','warehouses'] loop
    execute format('drop trigger if exists audit_%1$s on %1$s', t);
    execute format('create trigger audit_%1$s after insert or update or delete on %1$s for each row execute function audit_row()', t);
  end loop;
end $$;
create or replace function touch_updated() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists products_touch on products;
create trigger products_touch before update on products for each row execute function touch_updated();

-- Auto status "out_of_stock" is shown from stock; product.status is the manual state.

-- ============ ROW LEVEL SECURITY ============
do $$ declare t text; begin
  foreach t in array array['staff','audit_log','categories','products','product_images','product_variants','warehouses','stock','stock_movements',
    'settings','shipping_rates','profiles','addresses','favourites','reviews','coupons','orders','order_items','order_status_log',
    'chat_sessions','chat_messages','support_requests','wa_log','events'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- staff
drop policy if exists staff_read on staff;       create policy staff_read on staff for select using (user_id = auth.uid() or has_role('manager'));
drop policy if exists staff_write on staff;      create policy staff_write on staff for all using (has_role('owner')) with check (has_role('owner'));
-- audit log: readable by owner/manager. Inserts only via triggers/functions (security definer).
drop policy if exists audit_read on audit_log;   create policy audit_read on audit_log for select using (has_role('manager'));
-- catalog
drop policy if exists cat_read on categories;    create policy cat_read on categories for select using (active or is_staff());
drop policy if exists cat_write on categories;   create policy cat_write on categories for all using (has_role('manager','content')) with check (has_role('manager','content'));
drop policy if exists prod_read on products;     create policy prod_read on products for select using (status in ('active','out_of_stock') or is_staff());
drop policy if exists prod_write on products;    create policy prod_write on products for all using (has_role('manager','content')) with check (has_role('manager','content'));
drop policy if exists img_read on product_images; create policy img_read on product_images for select using (true);
drop policy if exists img_write on product_images; create policy img_write on product_images for all using (has_role('manager','content')) with check (has_role('manager','content'));
drop policy if exists var_read on product_variants; create policy var_read on product_variants for select using (true);
drop policy if exists var_write on product_variants; create policy var_write on product_variants for all using (has_role('manager','content','inventory')) with check (has_role('manager','content','inventory'));
drop policy if exists wh_read on warehouses;     create policy wh_read on warehouses for select using (is_staff());
drop policy if exists wh_write on warehouses;    create policy wh_write on warehouses for all using (has_role('manager')) with check (has_role('manager'));
drop policy if exists stock_read on stock;       create policy stock_read on stock for select using (is_staff());   -- writes only via adjust_stock / transfer_stock / place_order
drop policy if exists mov_read on stock_movements; create policy mov_read on stock_movements for select using (has_role('manager','inventory'));
-- settings / shipping
drop policy if exists set_read on settings;      create policy set_read on settings for select using (key not like 'private\_%' or has_role('manager'));
drop policy if exists set_write on settings;     create policy set_write on settings for all using (has_role('manager','content')) with check (has_role('manager','content'));
drop policy if exists ship_read on shipping_rates; create policy ship_read on shipping_rates for select using (active or is_staff());
drop policy if exists ship_write on shipping_rates; create policy ship_write on shipping_rates for all using (has_role('manager')) with check (has_role('manager'));
-- customers: each sees only own data
drop policy if exists prof_own on profiles;      create policy prof_own on profiles for select using (id = auth.uid() or has_role('manager','orders'));
drop policy if exists prof_upd on profiles;      create policy prof_upd on profiles for update using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists prof_ins on profiles;      create policy prof_ins on profiles for insert with check (id = auth.uid());
drop policy if exists addr_own on addresses;     create policy addr_own on addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists fav_own on favourites;     create policy fav_own on favourites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists rev_read on reviews;       create policy rev_read on reviews for select using (status = 'approved' or user_id = auth.uid() or has_role('manager','content'));
drop policy if exists rev_ins on reviews;        create policy rev_ins on reviews for insert with check (user_id = auth.uid() and status = 'pending');
drop policy if exists rev_del on reviews;        create policy rev_del on reviews for delete using (user_id = auth.uid() or has_role('manager','content'));
-- coupons: staff only (customers apply them through quote_order / place_order)
drop policy if exists coup_all on coupons;       create policy coup_all on coupons for all using (has_role('manager')) with check (has_role('manager'));
-- orders: owner of the order or staff; no direct writes (use place_order / set_order_status)
drop policy if exists ord_read on orders;        create policy ord_read on orders for select using (user_id = auth.uid() or has_role('manager','orders'));
drop policy if exists oi_read on order_items;    create policy oi_read on order_items for select using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or has_role('manager','orders'))));
drop policy if exists osl_read on order_status_log; create policy osl_read on order_status_log for select using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or has_role('manager','orders'))));
-- chat: staff only (customers go through the support-chat Edge Function)
drop policy if exists cs_staff on chat_sessions; create policy cs_staff on chat_sessions for all using (has_role('manager','orders','content')) with check (has_role('manager','orders','content'));
drop policy if exists cm_staff on chat_messages; create policy cm_staff on chat_messages for all using (has_role('manager','orders','content')) with check (has_role('manager','orders','content') and role = 'admin');
drop policy if exists sr_staff on support_requests; create policy sr_staff on support_requests for all using (has_role('manager','orders','content')) with check (has_role('manager','orders','content'));
drop policy if exists wa_staff on wa_log;        create policy wa_staff on wa_log for all using (has_role('manager','orders')) with check (has_role('manager','orders'));
drop policy if exists ev_read on events;         create policy ev_read on events for select using (has_role('manager'));

-- ============ STORAGE (product images) ============
insert into storage.buckets(id, name, public) values ('products', 'products', true) on conflict do nothing;
drop policy if exists "products read" on storage.objects;
create policy "products read" on storage.objects for select using (bucket_id = 'products');
drop policy if exists "products staff write" on storage.objects;
create policy "products staff write" on storage.objects for insert with check (bucket_id = 'products' and has_role('manager','content'));
drop policy if exists "products staff update" on storage.objects;
create policy "products staff update" on storage.objects for update using (bucket_id = 'products' and has_role('manager','content'));
drop policy if exists "products staff delete" on storage.objects;
create policy "products staff delete" on storage.objects for delete using (bucket_id = 'products' and has_role('manager','content'));

-- ============ REALTIME (live chat in the panel) ============
do $$ begin
  begin alter publication supabase_realtime add table chat_messages; exception when others then null; end;
  begin alter publication supabase_realtime add table chat_sessions; exception when others then null; end;
end $$;

-- ============ SEED DATA (editable from the panel) ============
insert into warehouses(name, address, priority) select 'المخزن الرئيسي', '', 1 where not exists (select 1 from warehouses);

insert into categories(slug, name_ar, name_en, sort)
select * from (values ('men','رجالي','Men',1),('women','حريمي','Women',2),('kids','أطفال','Kids',3),('accessories','اكسسوارات','Accessories',4)) v(slug,a,b,c)
where not exists (select 1 from categories);
insert into categories(slug, parent_id, name_ar, name_en, sort)
select v.slug, (select id from categories where slug = v.parent), v.a, v.b, v.c
from (values ('pants','men','بناطيل','Pants',1),('shorts','men','شورتات','Shorts',2),('t-shirts','men','تيشيرتات','T-Shirts',3),
             ('shoes','men','احذية','Shoes',4),('bags','accessories','شنط','Bags',1),('watches','accessories','ساعات','Watches',2)) v(slug,parent,a,b,c)
where not exists (select 1 from categories where slug = v.slug);

-- Shipping per governorate: prices start at 0 and INACTIVE. The owner sets real prices in the panel (no invented prices).
insert into shipping_rates(governorate, price, active)
select g, 0, false from unnest(array['القاهرة','الجيزة','الإسكندرية','القليوبية','الشرقية','الدقهلية','البحيرة','المنوفية','الغربية','كفر الشيخ','دمياط','بورسعيد','الإسماعيلية','السويس','شمال سيناء','جنوب سيناء','الفيوم','بني سويف','المنيا','أسيوط','سوهاج','قنا','الأقصر','أسوان','البحر الأحمر','الوادي الجديد','مطروح']) g
on conflict do nothing;

insert into settings(key, value) values
 ('store', '{"name_ar":"توب زيرو","name_en":"TOP ZERO","tagline_ar":"من أجل راحتك","tagline_en":"For Your Comfort","email":"topzerostore@gmail.com","whatsapp":"201031647284","facebook":"https://www.facebook.com/share/1Kqpcyc4X4/","instagram":"https://www.instagram.com/topzero.0000","currency_ar":"ج.م","currency_en":"EGP","low_stock_threshold":3,"announcement_ar":"","announcement_en":""}'),
 ('home', '{"hero":{"title_ar":"من أجل راحتك","title_en":"For Your Comfort","sub_ar":"ستريت وير مصري بتصميم مريح","sub_en":"Egyptian streetwear made for comfort","image":"","btn_ar":"تسوق الآن","btn_en":"Shop now","link":"shop.html"},"sections":[{"id":"categories","on":true},{"id":"new","on":true},{"id":"best","on":true},{"id":"featured","on":true},{"id":"sale","on":true},{"id":"about","on":true},{"id":"social","on":true}],"about_ar":"TOP ZERO براند ملابس مصري ستريت وير. هدفنا راحتك.","about_en":"TOP ZERO is an Egyptian streetwear brand built around your comfort."}'),
 ('meta', '{"pixel_enabled":false,"pixel_id":"","capi_enabled":false}'),
 ('automation', '{"ai_agent_enabled":true,"support_bot_enabled":true,"automation_enabled":true}'),
 ('whatsapp', '{"enabled":true,"mode":"manual","templates":{"order_confirm":{"on":true,"ar":"أهلاً {name}، طلبك رقم {order_no} بإجمالي {total} جنيه. اكتب 1 لتأكيد الطلب، 2 لإلغائه، 3 لتعديل البيانات.","en":"Hi {name}, your order #{order_no} total {total} EGP. Reply 1 to confirm, 2 to cancel, 3 to edit details."},"processing":{"on":true,"ar":"طلبك رقم {order_no} قيد التجهيز.","en":"Your order #{order_no} is being prepared."},"shipped":{"on":true,"ar":"طلبك رقم {order_no} اتشحن وفي الطريق ليك.","en":"Your order #{order_no} has shipped."},"delivered":{"on":true,"ar":"طلبك رقم {order_no} اتسلم. شكراً لثقتك في TOP ZERO.","en":"Your order #{order_no} was delivered. Thank you!"},"cancelled":{"on":true,"ar":"تم إلغاء طلبك رقم {order_no}.","en":"Your order #{order_no} was cancelled."},"support":{"on":true,"ar":"استلمنا طلب الدعم وهنتواصل معاك على واتساب.","en":"We received your support request and will contact you on WhatsApp."}}}')
on conflict do nothing;

-- ============ STAFF MANAGEMENT (owner only) ============
-- The person must already have an account (sign up once on the store/admin login page).
create or replace function add_staff(p_email text, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not has_role('owner') then raise exception 'forbidden'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'user_not_found'; end if;
  insert into staff(user_id, email, role) values (uid, lower(trim(p_email)), p_role)
  on conflict (user_id) do update set role = excluded.role, active = true;
end $$;
