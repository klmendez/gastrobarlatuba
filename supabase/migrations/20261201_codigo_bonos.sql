create or replace function public.create_gift_voucher(p_kind text,p_units integer,p_price integer,p_method text,p_buyer text,p_recipient text,p_expires date,p_request uuid)
returns text language plpgsql security definer set search_path='' as $$
declare result text; existing public.gift_vouchers%rowtype;
begin
 if not coalesce(public.is_la_tuba_admin(),false) and public.la_tuba_staff_role() is distinct from 'caja' then raise exception 'Acceso denegado'; end if;
 if p_request is null or p_kind not in ('almuerzos','saldo') or p_units is null or p_units<=0 or p_units>100000000 or p_price is null or p_price<=0 or p_method not in ('Efectivo','Transferencia') or length(trim(coalesce(p_buyer,''))) not between 2 and 100 or (p_kind='almuerzos' and p_units>1000) or (p_kind='saldo' and p_price<>p_units) or (p_expires is not null and p_expires < (now() at time zone 'America/Bogota')::date) then raise exception 'Revisa los datos del bono'; end if;
 perform pg_advisory_xact_lock(hashtext(p_request::text));
 select * into existing from public.gift_vouchers where request_id=p_request;
 if found then
  if existing.kind<>p_kind or existing.initial_units<>p_units or existing.sale_price<>p_price or existing.payment_method<>p_method or existing.buyer<>trim(p_buyer) or existing.recipient is distinct from nullif(trim(p_recipient),'') or existing.expires_on is distinct from p_expires then raise exception 'Solicitud reutilizada con datos distintos'; end if;
  return existing.code;
 end if;
 for attempt in 1..20 loop
  result := upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
  begin
   insert into public.gift_vouchers(code,kind,initial_units,remaining_units,sale_price,payment_method,buyer,recipient,expires_on,created_by,request_id)
   values(result,p_kind,p_units,p_units,p_price,p_method,trim(p_buyer),nullif(trim(p_recipient),''),p_expires,coalesce(auth.jwt()->>'email','Sistema'),p_request);
   return result;
  exception when unique_violation then
   if exists(select 1 from public.gift_vouchers where request_id=p_request) then raise; end if;
  end;
 end loop;
 raise exception 'No se pudo generar un codigo de bono disponible';
end $$;
revoke all on function public.create_gift_voucher(text,integer,integer,text,text,text,date,uuid) from public,anon;
grant execute on function public.create_gift_voucher(text,integer,integer,text,text,text,date,uuid) to authenticated;

