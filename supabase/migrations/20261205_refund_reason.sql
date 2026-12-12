do $migration$
declare
  definition text := pg_get_functiondef('public.record_order_payment(uuid,integer,text,uuid,text)'::regprocedure);
  guard text := 'if p_amount < 0 and nullif(trim(p_note), '''') is null then raise exception ''Indica el motivo de la devolución''; end if;';
  anchor text := 'if not public.is_la_tuba_admin() then raise exception ''Acceso denegado''; end if;';
begin
  if position(guard in definition) > 0 then return; end if;
  if position(anchor in definition) = 0 then raise exception 'No se pudo validar la rutina de cobros'; end if;
  execute replace(definition, anchor, anchor || E'\n  ' || guard);
end
$migration$;
