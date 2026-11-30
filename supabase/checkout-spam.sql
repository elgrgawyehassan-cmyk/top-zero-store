-- checkout-spam.sql — spam protection for place_order (run once in the SQL Editor; safe to re-run).
-- 1) Honeypot: the checkout form carries a hidden "website" field no human sees.
--    If it is filled, a bot did it: we fake success and store nothing.
-- 2) Time-trap: the form sends "t0" (page-open time, ms epoch). Submissions
--    faster than 3 seconds are rejected. Only applied when t0 is plausible.
-- 3) Per-phone rate limits: max 1 order per 60 seconds and 6 per 24 hours.
--    Idempotent retries still return the original order (checked first).
-- Fully backward compatible: older checkout pages without t0/website keep working.

create or replace function place_order(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  q jsonb; o orders; ln jsonb; need int; take int; s record; before int; v_key text := nullif(p->>'idempotency_key','');
  v_name text := trim(coalesce(p->>'name','')); v_phone text := trim(coalesce(p->>'phone',''));
  v_t0 bigint; v_now bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  -- honeypot: only a bot fills this
  if nullif(trim(coalesce(p->>'website','')), '') is not null then
    return jsonb_build_object('order_no', 0, 'total', 0, 'duplicate', false);
  end if;
  if v_key is not null then
    select * into o from orders where idempotency_key = v_key;
    if found then return jsonb_build_object('order_no', o.order_no, 'total', o.total, 'duplicate', true); end if;
  end if;
  -- time-trap (skip when t0 is missing or implausible, so legit users never get blocked by a wrong clock)
  begin v_t0 := nullif(p->>'t0', '')::bigint; exception when others then v_t0 := null; end;
  if v_t0 is not null and v_t0 <= v_now + 300000 and v_now - v_t0 < 3000 then
    raise exception 'too_fast';
  end if;
  if length(v_name) < 2 then raise exception 'name_required'; end if;
  if v_phone !~ '^\+?[0-9 ]{10,15}$' then raise exception 'phone_invalid'; end if;
  if length(trim(coalesce(p->>'address',''))) < 5 then raise exception 'address_required'; end if;
  -- per-phone rate limits
  if exists (select 1 from orders where phone = v_phone and created_at > now() - interval '60 seconds') then
    raise exception 'slow_down';
  end if;
  if (select count(*) from orders where phone = v_phone and created_at > now() - interval '24 hours') >= 6 then
    raise exception 'daily_limit';
  end if;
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
