-- Second phone (optional), paid flag, lighter manual orders.
alter table orders add column if not exists phone2 text;
alter table orders add column if not exists is_paid boolean not null default false;

do $$ declare d text; d0 text; begin
  -- place_order: accept optional phone2
  d0 := pg_get_functiondef('place_order(jsonb)'::regprocedure); d := d0;
  d := replace(d, 'insert into orders(user_id, customer_name, phone, governorate', 'insert into orders(user_id, customer_name, phone, phone2, governorate');
  d := replace(d, 'values (auth.uid(), v_name, v_phone, p->>''governorate''', 'values (auth.uid(), v_name, v_phone, nullif(trim(coalesce(p->>''phone2'','''')),''''), p->>''governorate''');
  d := replace(d, 'if v_phone !~ ''^\+?[0-9 ]{10,15}$'' then raise exception ''phone_invalid''; end if;', 'if v_phone !~ ''^\+?[0-9 ]{10,15}$'' then raise exception ''phone_invalid''; end if; if length(trim(coalesce(p->>''phone2'',''''))) > 0 and trim(p->>''phone2'') !~ ''^\+?[0-9 ]{10,15}$'' then raise exception ''phone_invalid''; end if;');
  if d = d0 or position('phone2, governorate' in d) = 0 or position('p->>''phone2'') !~' in d) = 0 or position('nullif(trim(coalesce(p->>''phone2''' in d) = 0 then raise exception 'place_order patch failed'; end if;
  execute d;
  -- compute_order: shipping override only for admin_create_order (flag set inside that function)
  d0 := pg_get_functiondef('compute_order(jsonb)'::regprocedure); d := d0;
  d := replace(d, 'select price into ship from shipping_rates where governorate = gov and active;' || E'\n' || '  if not found then raise exception ''shipping_unavailable''; end if;',
    'if current_setting(''tz.admin_order'', true) = ''1'' and (p ? ''shipping_override'') then ship := (p->>''shipping_override'')::numeric; else select price into ship from shipping_rates where governorate = gov and active;' || E'\n' || '  if not found then raise exception ''shipping_unavailable''; end if; end if;');
  if d = d0 then raise exception 'compute_order patch failed'; end if;
  execute d;
end $$;

create or replace function admin_create_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q jsonb; o orders; ln jsonb; need int; take int; s record; disc numeric := coalesce(nullif(p->>'discount','')::numeric, 0);
  v_name text := trim(coalesce(p->>'name','')); v_phone text := trim(coalesce(p->>'phone','')); v_phone2 text := trim(coalesce(p->>'phone2',''));
  src text := coalesce(nullif(p->>'source',''), 'other'); st text := coalesce(nullif(p->>'status',''), 'pending'); paid boolean := coalesce((p->>'paid')::boolean, false);
  ship numeric := coalesce(nullif(p->>'shipping','')::numeric, 0);
begin
  if not can_edit('orders') then raise exception 'forbidden'; end if;
  if src not in ('messenger','whatsapp','phone','other') then raise exception 'bad_source'; end if;
  if st not in ('pending','confirmed','processing','shipped','delivered') then raise exception 'bad_status'; end if;
  if length(v_name) < 2 then raise exception 'name_required'; end if;
  if v_phone <> '' and v_phone !~ '^\+?[0-9 ]{10,15}$' then raise exception 'phone_invalid'; end if;
  if v_phone2 <> '' and v_phone2 !~ '^\+?[0-9 ]{10,15}$' then raise exception 'phone_invalid'; end if;
  if disc < 0 or ship < 0 then raise exception 'bad_amount'; end if;
  perform set_config('tz.admin_order', '1', true);
  q := compute_order((p - 'coupon') || jsonb_build_object('shipping_override', ship));
  perform set_config('tz.admin_order', '', true);
  if disc > (q->>'subtotal')::numeric then raise exception 'discount_too_big'; end if;
  insert into orders(user_id, customer_name, phone, phone2, governorate, city, address, notes, subtotal, discount, shipping, total, order_source, is_paid, status, utm, stock_deducted)
  values (null, v_name, v_phone, nullif(v_phone2,''), coalesce(p->>'governorate',''), coalesce(p->>'city',''), trim(coalesce(p->>'address','')), p->>'notes',
          (q->>'subtotal')::numeric, disc, ship, (q->>'subtotal')::numeric - disc + ship, src, paid, st, jsonb_build_object('manual', true, 'source', src), true)
  returning * into o;
  for ln in select * from jsonb_array_elements(q->'lines') loop
    insert into order_items(order_id, product_id, variant_id, name, color, size, qty, unit_price)
    values (o.id, (ln->>'product_id')::uuid, (ln->>'variant_id')::uuid, ln->>'name_en', ln->>'color', ln->>'size', (ln->>'qty')::int, (ln->>'unit_price')::numeric);
    need := (ln->>'qty')::int;
    for s in select st2.warehouse_id, st2.qty from stock st2 join warehouses w on w.id = st2.warehouse_id and w.active
             where st2.variant_id = (ln->>'variant_id')::uuid and st2.qty > 0 order by w.priority desc, st2.qty desc for update of st2 loop
      exit when need = 0;
      take := least(need, s.qty);
      update stock set qty = qty - take where variant_id = (ln->>'variant_id')::uuid and warehouse_id = s.warehouse_id;
      insert into stock_movements(variant_id, warehouse_id, qty_before, qty_after, delta, reason, ref, actor)
      values ((ln->>'variant_id')::uuid, s.warehouse_id, s.qty, s.qty - take, -take, 'sale', 'order:' || o.id, auth.uid());
      need := need - take;
    end loop;
    if need > 0 then raise exception 'out_of_stock:%', ln->>'name_en'; end if;
    update products set sold_count = sold_count + (ln->>'qty')::int where id = (ln->>'product_id')::uuid;
  end loop;
  insert into order_status_log(order_id, from_status, to_status, actor, actor_email, note)
  values (o.id, null, st, auth.uid(), (select email from auth.users where id = auth.uid()), 'manual order (' || src || ')' || case when paid then ' - paid' else '' end);
  insert into audit_log(actor, actor_email, source, action, entity, entity_id, details)
  values (auth.uid(), (select email from auth.users where id = auth.uid()), 'panel', 'orders.create_manual', 'orders', o.id::text,
          jsonb_build_object('order_no', o.order_no, 'customer', v_name, 'source', src, 'total', o.total, 'discount', disc, 'paid', paid, 'status', st));
  return jsonb_build_object('order_no', o.order_no, 'total', o.total, 'id', o.id);
end $$;
revoke all on function admin_create_order(jsonb) from public, anon;
grant execute on function admin_create_order(jsonb) to authenticated;
