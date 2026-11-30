-- Staff permissions: per-section none / view / edit. Owner = everything.
-- Sections: orders, products, stock, customers, coupons, shipping, settings, chat, visitors, reports, audit
alter table staff add column if not exists perms jsonb not null default '{}'::jsonb;
alter table staff drop constraint if exists staff_role_check;
alter table staff add constraint staff_role_check check (role in ('owner','staff','manager','inventory','orders','content'));

create or replace function perm_level(sec text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select case when s.role in ('owner','manager') then 'edit'
                               when s.role = 'staff' then coalesce(nullif(s.perms->>sec, ''), 'none')
                               else 'none' end
                   from staff s where s.user_id = auth.uid() and s.active), 'none')
$$;
create or replace function can_view(sec text) returns boolean language sql stable as $$ select perm_level(sec) in ('view','edit') $$;
create or replace function can_edit(sec text) returns boolean language sql stable as $$ select perm_level(sec) = 'edit' $$;
create or replace function my_perms() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select case when s.role in ('owner','manager') then
      jsonb_build_object('orders','edit','products','edit','stock','edit','customers','edit','coupons','edit','shipping','edit','settings','edit','chat','edit','visitors','edit','reports','edit','audit', case when s.role='owner' then 'edit' else 'view' end)
    else s.perms end from staff s where s.user_id = auth.uid() and s.active), '{}'::jsonb)
$$;
grant execute on function perm_level(text), can_view(text), can_edit(text), my_perms() to authenticated;

-- guard: nobody can deactivate / demote / delete the last owner, and nobody can deactivate or change their own row from the panel
create or replace function staff_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and old.active and (tg_op = 'DELETE' or new.active is not true or new.role <> 'owner') then
    if not exists (select 1 from staff where role = 'owner' and active and user_id <> old.user_id) then raise exception 'last_owner'; end if;
  end if;
  if auth.uid() is not null and old.user_id = auth.uid() and (tg_op = 'DELETE' or new.active is not true or new.role <> old.role) then raise exception 'self_change'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists a_staff_guard on staff;
create trigger a_staff_guard before update or delete on staff for each row execute function staff_guard();

-- function guards
do $$ declare f record; d text; begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('set_order_status','adjust_stock','transfer_stock','moderate_review','stats_summary') loop
    d := pg_get_functiondef(f.oid);
    d := replace(d, 'has_role(''manager'',''orders'',''inventory'',''content'')', 'can_view(''reports'')');
    d := replace(d, 'has_role(''manager'',''orders'')', 'can_edit(''orders'')');
    d := replace(d, 'has_role(''manager'',''inventory'')', 'can_edit(''stock'')');
    d := replace(d, 'has_role(''manager'',''content'')', 'can_edit(''products'')');
    execute d;
  end loop;
end $$;

-- write policies split into insert/update/delete
do $$ declare r record; begin
  for r in select * from (values ('categories','cat_write','products'),('products','prod_write','products'),('product_images','img_write','products'),('product_variants','var_write','products'),
                                 ('warehouses','wh_write','stock'),('shipping_rates','ship_write','shipping'),('settings','set_write','settings'),('coupons','coup_all','coupons')) v(tbl, pol, sec) loop
    execute format('drop policy if exists %I on %I', r.pol, r.tbl);
    execute format('drop policy if exists %I on %I', r.pol || '_i', r.tbl);
    execute format('drop policy if exists %I on %I', r.pol || '_u', r.tbl);
    execute format('drop policy if exists %I on %I', r.pol || '_d', r.tbl);
    execute format('create policy %I on %I for insert with check (can_edit(%L))', r.pol || '_i', r.tbl, r.sec);
    execute format('create policy %I on %I for update using (can_edit(%L)) with check (can_edit(%L))', r.pol || '_u', r.tbl, r.sec, r.sec);
    execute format('create policy %I on %I for delete using (can_edit(%L))', r.pol || '_d', r.tbl, r.sec);
  end loop;
  -- chat tables: view = read, edit = reply / take over
  for r in select * from (values ('chat_sessions','cs_staff','chat'),('chat_messages','cm_staff','chat'),('support_requests','sr_staff','chat'),('wa_log','wa_staff','orders')) v(tbl, pol, sec) loop
    execute format('drop policy if exists %I on %I', r.pol, r.tbl);
    execute format('drop policy if exists %I on %I', r.pol || '_s', r.tbl);
    execute format('drop policy if exists %I on %I', r.pol || '_i', r.tbl);
    execute format('drop policy if exists %I on %I', r.pol || '_u', r.tbl);
    execute format('drop policy if exists %I on %I', r.pol || '_d', r.tbl);
    execute format('create policy %I on %I for select using (can_view(%L))', r.pol || '_s', r.tbl, r.sec);
    execute format('create policy %I on %I for insert with check (can_edit(%L)%s)', r.pol || '_i', r.tbl, r.sec, case when r.tbl = 'chat_messages' then ' and role = ''admin''' else '' end);
    execute format('create policy %I on %I for update using (can_edit(%L)) with check (can_edit(%L))', r.pol || '_u', r.tbl, r.sec, r.sec);
    execute format('create policy %I on %I for delete using (can_edit(%L))', r.pol || '_d', r.tbl, r.sec);
  end loop;
end $$;
create policy coup_r on coupons for select using (can_view('coupons'));

-- read policies
drop policy if exists audit_read on audit_log;      create policy audit_read on audit_log for select using (can_view('audit'));
drop policy if exists mov_read on stock_movements;  create policy mov_read on stock_movements for select using (can_view('stock'));
drop policy if exists set_read on settings;         create policy set_read on settings for select using (key not like 'private\_%' or can_view('settings'));
drop policy if exists prof_own on profiles;         create policy prof_own on profiles for select using (id = auth.uid() or can_view('customers') or can_view('orders'));
drop policy if exists rev_read on reviews;          create policy rev_read on reviews for select using (status = 'approved' or user_id = auth.uid() or can_view('products'));
drop policy if exists rev_del on reviews;           create policy rev_del on reviews for delete using (user_id = auth.uid() or can_edit('products'));
drop policy if exists ord_read on orders;           create policy ord_read on orders for select using (user_id = auth.uid() or can_view('orders'));
drop policy if exists oi_read on order_items;       create policy oi_read on order_items for select using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or can_view('orders'))));
drop policy if exists osl_read on order_status_log; create policy osl_read on order_status_log for select using (exists (select 1 from orders o where o.id = order_id and (o.user_id = auth.uid() or can_view('orders'))));
drop policy if exists ev_read on events;            create policy ev_read on events for select using (can_view('visitors'));
drop policy if exists "products staff write" on storage.objects;  create policy "products staff write" on storage.objects for insert with check (bucket_id = 'products' and can_edit('products'));
drop policy if exists "products staff update" on storage.objects; create policy "products staff update" on storage.objects for update using (bucket_id = 'products' and can_edit('products'));
drop policy if exists "products staff delete" on storage.objects; create policy "products staff delete" on storage.objects for delete using (bucket_id = 'products' and can_edit('products'));
select 'left_has_role', (select count(*) from pg_policies where (coalesce(qual,'')||coalesce(with_check,'')) ilike '%has_role(''manager''%') || '/' || (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and prosrc ilike '%has_role(''manager''%' and proname<>'add_staff');
