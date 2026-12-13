-- One-time conversion for the five HamasPhone laptops. Run only after client 1.18.77 is deployed.
-- Refuses to proceed if the products/options or order references have changed since the review.
begin;
lock table public.restore_products, public.restore_product_variants, public.restore_collection_products, public.restore_order_items in share row exclusive mode;
do $$
declare ids text[] := array['dell-11pousse','delli3','hp-11pousse','hp-14pousse','hp-14pousse-2'];
  n integer;
begin
  select count(distinct p.id) into n from public.restore_products p
    join public.restore_collection_products cp on cp.product_id=p.id
    where p.id=any(ids) and cp.collection_id in ('cat-mxi9qs9o','cat-mxi9t7qx');
  if n <> 5 then raise exception 'Laptop list changed; no conversion performed'; end if;
  if exists (select 1 from public.restore_order_items oi join public.restore_product_variants v on v.id=oi.variant_id where v.product_id=any(ids)) then
    raise exception 'Laptop variants are referenced by orders; review order history first';
  end if;
  if exists (select 1 from public.restore_products p where p.id=any(ids) and
    ((select count(*) from public.restore_product_variants v where v.product_id=p.id)=0
    or (select count(distinct v.storage) from public.restore_product_variants v where v.product_id=p.id)<>1
    or exists(select 1 from public.restore_product_variants v where v.product_id=p.id and coalesce(v.price_delta,0)<>0))) then
    raise exception 'Laptop options or prices changed; no conversion performed';
  end if;
  update public.restore_products p set
    stock=1000,
    specs=case when coalesce(p.specs,'{}'::jsonb) ? 'legacyStorage' then p.specs else
      jsonb_set(coalesce(p.specs,'{}'::jsonb),'{legacyStorage}',jsonb_build_object('label',jsonb_build_object('ar','السعة السابقة','fr','Capacité précédente'),'value',(select min(v.storage) from public.restore_product_variants v where v.product_id=p.id),'choices','[]'::jsonb),true) end,
    extra=(coalesce(p.extra,'{}'::jsonb) - 'options' - 'colors' - 'optionName' - 'optionComparePrices' - '_variantDetails') || jsonb_build_object('type','Laptop','options','[]'::jsonb,'colors','[]'::jsonb)
    where p.id=any(ids);
  delete from public.restore_product_variants where product_id=any(ids);
end $$;
commit;
