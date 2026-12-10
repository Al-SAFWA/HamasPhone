-- Preserve the server-validated option as it was when the order was placed.
-- Dynamic guard retains all previously applied validation and grants.
do $migration$
declare
  definition text;
  needle text := '''variantId'',v_v.id,''title'',v_p.title';
  replacement text := '''variantId'',v_v.id,''variantColor'',v_v.color,''variantStorage'',v_v.storage,''title'',v_p.title';
begin
  select pg_get_functiondef('public.restore_create_order_v2(jsonb)'::regprocedure) into definition;
  if position(replacement in definition)>0 then return; end if;
  if (length(definition)-length(replace(definition,needle,'')))/length(needle) <> 1 then
    raise exception 'Unexpected order function; snapshot not installed';
  end if;
  execute replace(definition,needle,replacement);
end $migration$;
