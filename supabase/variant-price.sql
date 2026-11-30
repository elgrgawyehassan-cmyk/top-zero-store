-- compute_order already honors per-variant price (coalesce(pv.price, pr.price)).
-- Add: admin_create_order may override the unit price per item (only inside that function, via the internal flag).
do $$ declare d text; d0 text; begin
  d0 := pg_get_functiondef('compute_order(jsonb)'::regprocedure); d := d0;
  d := replace(d, 'if v.status <> ''active'' then raise exception ''product_unavailable:%'', v.name_en; end if;', 'if v.status <> ''active'' then raise exception ''product_unavailable:%'', v.name_en; end if; if current_setting(''tz.admin_order'', true) = ''1'' and (it ? ''unit_price'') then v.price := (it->>''unit_price'')::numeric; if v.price < 0 then raise exception ''bad_amount''; end if; end if;');
  if d = d0 then raise exception 'unit price patch failed'; end if;
  execute d;
end $$;
