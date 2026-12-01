do $$
declare definition text; revised text;
begin
 select pg_get_functiondef('public.create_order_record(jsonb)'::regprocedure) into definition;
 revised := replace(definition, 'if clean_phone = '''' and not admin_sale then', 'if clean_phone = '''' and not admin_sale and not (payload->>''canal'' = ''admin'' and public.la_tuba_staff_role() is not null and payload->''cliente''->>''generico'' = ''true'' and payload->>''servicio'' in (''local'',''llevar'')) then');
 if revised = definition and position('payload->''cliente''->>''generico''' in definition) = 0 then raise exception 'No se pudo configurar el cliente generico'; end if;
 if revised <> definition then execute revised; end if;
end $$;
