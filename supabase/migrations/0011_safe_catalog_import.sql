-- One-time atomic import of a published legacy catalog. Does not alter restore_state.
-- The browser must protect or publish its local draft before calling this function.
create or replace function public.restore_import_catalog_atomic(p_source jsonb, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_state jsonb;
  v_item jsonb;
  v_products jsonb := p_payload->'products';
  v_collections jsonb := p_payload->'collections';
  v_coupons jsonb := p_payload->'coupons';
begin
  if not public.is_staff() then raise exception 'forbidden' using errcode='42501'; end if;
  lock table public.restore_state, public.restore_catalog_meta, public.restore_products,
    public.restore_product_variants, public.restore_collections, public.restore_collection_products,
    public.restore_coupons, public.restore_orders in share row exclusive mode;
  select data into v_state from public.restore_state where id='main' for update;
  if v_state is distinct from p_source then raise exception 'Published catalog changed; reload and retry'; end if;
  if jsonb_typeof(v_products) is distinct from 'array' or jsonb_typeof(v_collections) is distinct from 'array'
     or jsonb_typeof(v_coupons) is distinct from 'array' then raise exception 'Invalid import payload'; end if;
  if jsonb_array_length(v_products) <> jsonb_array_length(coalesce(v_state->'products','[]'::jsonb))
    or jsonb_array_length(v_collections) <> jsonb_array_length(coalesce(v_state->'collections','[]'::jsonb))
    or jsonb_array_length(v_coupons) <> jsonb_array_length(coalesce(v_state#>'{settings,coupons}','[]'::jsonb)) then
    raise exception 'Import counts do not match the published catalog';
  end if;
  if exists(select 1 from public.restore_products) or exists(select 1 from public.restore_product_variants)
    or exists(select 1 from public.restore_collections) or exists(select 1 from public.restore_collection_products)
    or exists(select 1 from public.restore_coupons) or exists(select 1 from public.restore_orders)
    or not exists(select 1 from public.restore_catalog_meta where id='main' and version=0) then
    raise exception 'Catalog is not empty or has been modified';
  end if;
  insert into public.restore_collections(id,handle,title,description,active,sort_order,extra)
  select id,handle,title,description,active,sort_order,extra from jsonb_to_recordset(v_collections)
    as x(id text,handle text,title jsonb,description jsonb,active boolean,sort_order int,extra jsonb);
  for v_item in select * from jsonb_array_elements(v_products) loop
    perform public.restore_upsert_product(v_item);
  end loop;
  insert into public.restore_coupons(code,type,value,min_total,expires_at,usage_limit,used_count,active,extra)
  select code,type,value,min_total,expires_at,usage_limit,coalesce(used_count,0),active,extra
  from jsonb_to_recordset(v_coupons) as x(code text,type text,value int,min_total int,expires_at timestamptz,
    usage_limit int,used_count int,active boolean,extra jsonb);
  update public.restore_catalog_meta set version=greatest(version,1), updated_at=now() where id='main';
  return jsonb_build_object('products',jsonb_array_length(v_products),'collections',jsonb_array_length(v_collections),
    'coupons',jsonb_array_length(v_coupons));
end $$;
revoke all on function public.restore_import_catalog_atomic(jsonb,jsonb) from public, anon;
grant execute on function public.restore_import_catalog_atomic(jsonb,jsonb) to authenticated;
