do $$
declare definition text; revised text;
begin
 select pg_get_functiondef('public.quote_order(jsonb)'::regprocedure) into definition;
 revised := replace(definition, 'public.is_la_tuba_admin() and payload->>''canal''=''admin''', '(public.is_la_tuba_admin() or public.la_tuba_staff_role() is not null) and payload->>''canal''=''admin''');
 if revised = definition and position('public.la_tuba_staff_role()' in definition) = 0 then raise exception 'No se pudo adaptar la cotización de pedidos'; end if;
 if revised <> definition then execute revised; end if;
end $$;

create or replace function public.staff_create_order(payload jsonb)
returns table(id uuid, order_number text)
language plpgsql security definer set search_path='' as $$
declare staff_role text := public.la_tuba_staff_role(); result record; safe_payload jsonb;
begin
 if staff_role is null then raise exception 'Acceso denegado'; end if;
 if staff_role <> 'caja' and payload->>'servicio' is distinct from 'local' then raise exception 'Los turnos solo pueden crear pedidos para mesas'; end if;
 if payload->>'servicio' not in ('local','llevar','domicilio') then raise exception 'Servicio inválido'; end if;
 if payload->>'servicio'='local' and coalesce(payload->'cliente'->>'mesa','') not in ('1','2','3','4','5','6','7') then raise exception 'Selecciona una mesa válida'; end if;
 safe_payload := payload || jsonb_build_object('canal','admin','estado','no_pagado');
 select * into result from public.create_public_order(safe_payload);
 update public.orders o set channel='admin' where o.id=result.id and o.business='la_tuba' and o.channel is distinct from 'admin';
 return query select result.id::uuid,result.order_number::text;
end $$;
revoke all on function public.staff_create_order(jsonb) from public,anon;
grant execute on function public.staff_create_order(jsonb) to authenticated;
do $$
declare definition text; revised text;
begin
 select pg_get_functiondef('public.log_la_tuba_order_activity()'::regprocedure) into definition;
 revised := replace(definition, 'if new.channel=''web'' then who := ''Cliente (web)''; end if;', 'if new.channel=''web'' and public.la_tuba_staff_role() is null then who := ''Cliente (web)''; end if;');
 if revised = definition and position('public.la_tuba_staff_role()' in definition) = 0 then raise exception 'No se pudo adaptar el historial de pedidos'; end if;
 if revised <> definition then execute revised; end if;
end $$;
