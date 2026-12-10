DO $migration$
DECLARE
  definition text;
  anchor text := 'select data->''settings'' into v_settings from public.restore_state where id=''main'';';
  guard text := $guard$
  -- Require published active delivery and payment selections before processing stock.
  if jsonb_typeof(v_settings->'cities') is distinct from 'array' or not exists (
    select 1 from jsonb_array_elements(coalesce(v_settings->'cities','[]'::jsonb)) e
    where coalesce((e->>'active')::boolean, true)
      and ((nullif(p_order#>>'{customer,cityId}','') is not null and e->>'id'=p_order#>>'{customer,cityId}')
       or (nullif(p_order#>>'{customer,cityId}','') is null and nullif(p_order#>>'{customer,city}','') is not null and (e#>>'{name,ar}'=p_order#>>'{customer,city}' or e#>>'{name,fr}'=p_order#>>'{customer,city}')))
  ) then raise exception 'Invalid delivery city'; end if;
  if jsonb_typeof(v_settings->'payments') is distinct from 'array' or not exists (
    select 1 from jsonb_array_elements(coalesce(v_settings->'payments','[]'::jsonb)) e
    where coalesce((e->>'active')::boolean,true) and nullif(p_order#>>'{payment,id}','') is not null and e->>'id'=p_order#>>'{payment,id}'
  ) then raise exception 'Invalid payment method'; end if;
  $guard$;
BEGIN
  select pg_get_functiondef('public.restore_create_order_v2(jsonb)'::regprocedure) into definition;
  if position('-- Require published active delivery and payment selections before processing stock.' in definition)>0 then return; end if;
  if (length(definition)-length(replace(definition,anchor,'')))/length(anchor) <> 1 then raise exception 'Unexpected order function; no changes made'; end if;
  execute replace(definition,anchor,anchor||E'\n'||guard);
END $migration$;
