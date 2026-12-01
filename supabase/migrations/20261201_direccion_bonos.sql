create or replace function public.gift_business_address() returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if not coalesce(public.is_la_tuba_admin(),false) and public.la_tuba_staff_role() is distinct from 'caja' then raise exception 'Acceso denegado'; end if;
 return coalesce((select value->>'address' from public.app_settings where key='gift_business_address'),'');
end $$;
revoke all on function public.gift_business_address() from public,anon;
grant execute on function public.gift_business_address() to authenticated;
create or replace function public.set_gift_business_address(p_address text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.is_la_tuba_admin(),false) then raise exception 'Acceso denegado'; end if;
 if length(trim(coalesce(p_address,''))) not between 3 and 200 then raise exception 'Revisa la direccion'; end if;
 insert into public.app_settings(key,value,updated_at) values('gift_business_address',jsonb_build_object('address',trim(p_address)),now())
 on conflict(key) do update set value=excluded.value,updated_at=excluded.updated_at;
end $$;
revoke all on function public.set_gift_business_address(text) from public,anon;
grant execute on function public.set_gift_business_address(text) to authenticated;
