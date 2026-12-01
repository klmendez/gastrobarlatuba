create table if not exists public.gift_vouchers (
 id uuid primary key default gen_random_uuid(), code text unique not null,
 kind text not null check(kind in ('almuerzos','saldo')),
 initial_units integer not null check(initial_units>0), remaining_units integer not null check(remaining_units>=0 and remaining_units<=initial_units),
 sale_price integer not null check(sale_price>0), payment_method text not null check(payment_method in ('Efectivo','Transferencia')),
 buyer text not null check(length(trim(buyer)) between 2 and 100), recipient text, expires_on date,
 created_at timestamptz not null default now(), created_by text not null,
 request_id uuid not null unique
);
create table if not exists public.gift_voucher_redemptions (
 id uuid primary key default gen_random_uuid(), voucher_id uuid not null references public.gift_vouchers(id),
 order_id uuid not null references public.orders(id) on delete restrict, units integer not null check(units>0),
 amount integer not null check(amount>0), request_id uuid not null unique,
 created_at timestamptz not null default now(), created_by text not null,
 reversed_at timestamptz, reversed_by text
);
alter table public.gift_vouchers enable row level security;
alter table public.gift_voucher_redemptions enable row level security;
revoke all on public.gift_vouchers,public.gift_voucher_redemptions from public,anon,authenticated;
grant select on public.gift_vouchers,public.gift_voucher_redemptions to authenticated;
drop policy if exists gift_vouchers_admin on public.gift_vouchers;
create policy gift_vouchers_admin on public.gift_vouchers for select to authenticated using(public.is_la_tuba_admin() or public.la_tuba_staff_role()='caja');
drop policy if exists gift_redemptions_admin on public.gift_voucher_redemptions;
create policy gift_redemptions_admin on public.gift_voucher_redemptions for select to authenticated using(public.is_la_tuba_admin());
alter table public.order_payments drop constraint if exists order_payments_method_check;
alter table public.order_payments add constraint order_payments_method_check check(method in ('Efectivo','Transferencia','Bono'));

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
 result := upper(substr(replace(gen_random_uuid()::text,'-',''),1,16));
 insert into public.gift_vouchers(code,kind,initial_units,remaining_units,sale_price,payment_method,buyer,recipient,expires_on,created_by,request_id)
 values(result,p_kind,p_units,p_units,p_price,p_method,trim(p_buyer),nullif(trim(p_recipient),''),p_expires,coalesce(auth.jwt()->>'email','Sistema'),p_request);
 return result;
end $$;
revoke all on function public.create_gift_voucher(text,integer,integer,text,text,text,date,uuid) from public,anon;
grant execute on function public.create_gift_voucher(text,integer,integer,text,text,text,date,uuid) to authenticated;

create or replace function public.lookup_gift_voucher(p_code text)
returns table(code text,kind text,remaining_units integer,expires_on date)
language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(public.is_la_tuba_admin(),false) and public.la_tuba_staff_role() is null then raise exception 'Acceso denegado'; end if;
 return query select v.code,v.kind,v.remaining_units,v.expires_on from public.gift_vouchers v where v.code=upper(trim(p_code));
end $$;
revoke all on function public.lookup_gift_voucher(text) from public,anon;
grant execute on function public.lookup_gift_voucher(text) to authenticated;

create or replace function public.redeem_gift_voucher(p_code text,p_order uuid,p_units integer,p_request uuid)
returns integer language plpgsql security definer set search_path='' as $$
declare role_name text := public.la_tuba_staff_role(); ord public.orders%rowtype; voucher public.gift_vouchers%rowtype; existing public.gift_voucher_redemptions%rowtype; amount_due integer; available_meals integer; menu_value integer;
begin
 if not coalesce(public.is_la_tuba_admin(),false) and role_name is null then raise exception 'Acceso denegado'; end if;
 if p_request is null or p_units is null or p_units<=0 then raise exception 'Cantidad invalida'; end if;
 perform pg_advisory_xact_lock(hashtext(p_request::text));
 select * into existing from public.gift_voucher_redemptions where request_id=p_request;
 if found then
  if existing.order_id<>p_order or existing.units<>p_units or not exists(select 1 from public.gift_vouchers where id=existing.voucher_id and code=upper(trim(p_code))) then raise exception 'Solicitud reutilizada con datos distintos'; end if;
  return existing.amount;
 end if;
 select * into ord from public.orders where id=p_order and business='la_tuba' for update;
 if not found or ord.status='cancelado' or (not coalesce(public.is_la_tuba_admin(),false) and role_name<>'caja' and ord.service<>'local') then raise exception 'Pedido no disponible'; end if;
 select * into voucher from public.gift_vouchers where code=upper(trim(p_code)) for update;
 if not found or voucher.remaining_units<p_units or (voucher.expires_on is not null and voucher.expires_on<(now() at time zone 'America/Bogota')::date) then raise exception 'Bono inexistente, vencido o sin saldo suficiente'; end if;
 amount_due:=ord.total-ord.paid_total;
 if amount_due<=0 then raise exception 'El pedido no tiene saldo pendiente'; end if;
 if voucher.kind='saldo' then
  if p_units>amount_due then raise exception 'El monto supera el saldo del pedido'; end if;
  amount_due:=p_units;
 else
  select count(*)::integer,coalesce(sum(unit_price),0)::integer into available_meals,menu_value from (
   select (i->'product'->'prices'->>'fijo')::integer unit_price from jsonb_array_elements(ord.items) i,
   lateral generate_series(1,(i->>'qty')::integer) where i->'product'->>'dailyMenuId' is not null order by 1 desc
   offset (select coalesce(sum(units),0) from public.gift_voucher_redemptions r join public.gift_vouchers v on v.id=r.voucher_id where r.order_id=ord.id and r.reversed_at is null and v.kind='almuerzos') limit p_units
  ) meals;
  if available_meals<p_units then raise exception 'El pedido no contiene suficientes menus del dia sin canjear'; end if;
  if amount_due<menu_value then raise exception 'El saldo pendiente no cubre los menus; revisa pagos o descuentos antes del canje'; end if;
  amount_due:=menu_value;
  if amount_due<=0 then raise exception 'El pedido no tiene saldo pendiente'; end if;
 end if;
 insert into public.gift_voucher_redemptions(voucher_id,order_id,units,amount,request_id,created_by) values(voucher.id,ord.id,p_units,amount_due,p_request,coalesce(auth.jwt()->>'email','Sistema'));
 update public.gift_vouchers set remaining_units=remaining_units-p_units where id=voucher.id;
 insert into public.order_payments(order_id,amount,method,request_id,note) values(ord.id,amount_due,'Bono',p_request,'Canje de bono '||voucher.code);
 update public.orders set paid_total=paid_total+amount_due,status=case when status='no_pagado' and paid_total+amount_due=total then 'pagado' else status end,updated_at=now() where id=ord.id;
 return amount_due;
end $$;
revoke all on function public.redeem_gift_voucher(text,uuid,integer,uuid) from public,anon;
grant execute on function public.redeem_gift_voucher(text,uuid,integer,uuid) to authenticated;
create or replace function public.protect_voucher_order() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.gift_voucher_redemptions r where r.order_id=old.id and r.reversed_at is null) then
  if tg_op='DELETE' then raise exception 'Revierte los canjes antes de eliminar el pedido'; end if;
  if new.status='cancelado' or new.items is distinct from old.items or new.total is distinct from old.total then raise exception 'Revierte los canjes antes de cancelar o editar productos y total'; end if;
  if new.paid_total < (select coalesce(sum(r.amount),0) from public.gift_voucher_redemptions r where r.order_id=old.id and r.reversed_at is null) then raise exception 'El cobro no puede ser menor que los bonos canjeados'; end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end $$;
drop trigger if exists protect_voucher_order on public.orders;
create trigger protect_voucher_order before update or delete on public.orders for each row execute function public.protect_voucher_order();

create or replace function public.reverse_gift_redemption(p_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r public.gift_voucher_redemptions%rowtype; ord public.orders%rowtype;
begin
 if not coalesce(public.is_la_tuba_admin(),false) then raise exception 'Solo administracion puede revertir canjes'; end if;
 select * into r from public.gift_voucher_redemptions where id=p_id;
 if not found then raise exception 'Canje no encontrado'; end if;
 select * into ord from public.orders where id=r.order_id for update;
 select * into r from public.gift_voucher_redemptions where id=p_id for update;
 if r.reversed_at is not null then return; end if;
 perform 1 from public.gift_vouchers where id=r.voucher_id for update;
 update public.gift_voucher_redemptions set reversed_at=now(),reversed_by=coalesce(auth.jwt()->>'email','Sistema') where id=r.id;
 update public.gift_vouchers set remaining_units=remaining_units+r.units where id=r.voucher_id;
 insert into public.order_payments(order_id,amount,method,request_id,note) values(r.order_id,-r.amount,'Bono',gen_random_uuid(),'Reversion de canje '||r.id);
 update public.orders set paid_total=paid_total-r.amount,status=case when status='pagado' then 'no_pagado' else status end,updated_at=now() where id=r.order_id;
end $$;
revoke all on function public.reverse_gift_redemption(uuid) from public,anon;
grant execute on function public.reverse_gift_redemption(uuid) to authenticated;


-- Estadísticas agregadas en servidor, accesibles únicamente a administradores.
create or replace function public.la_tuba_statistics(p_from date, p_until date)
returns jsonb language plpgsql security definer set search_path=public as $$
declare result jsonb;
begin
  if not public.is_la_tuba_admin() then raise exception 'Acceso denegado'; end if;
  if p_from is null or p_until is null or p_from >= p_until or p_until - p_from > 3660 then raise exception 'Periodo inválido'; end if;
  with selected as (
    select * from public.orders where business='la_tuba'
      and created_at >= (p_from::timestamp at time zone 'America/Bogota')
      and created_at < (p_until::timestamp at time zone 'America/Bogota')
  ), payments as (
    select p.amount,p.method from public.order_payments p join public.orders o on o.id=p.order_id
    where o.business='la_tuba' and p.created_at >= (p_from::timestamp at time zone 'America/Bogota')
      and p.created_at < (p_until::timestamp at time zone 'America/Bogota')
  ), products as (
    select coalesce(nullif(trim(i->'product'->>'name'),''),'Producto') name,
      sum(case when coalesce(i->>'qty','') ~ '^[0-9]+$' then (i->>'qty')::integer else 0 end)::bigint quantity
    from selected o cross join lateral jsonb_array_elements(o.items) i
    where o.status <> 'cancelado' group by 1 order by quantity desc, name limit 8
  )
  select jsonb_build_object(
    'orders', (select count(*) from selected),
    'active_orders', (select count(*) from selected where status <> 'cancelado'),
    'cancelled', (select count(*) from selected where status = 'cancelado'),
    'order_total', (select coalesce(sum(total),0) from selected where status <> 'cancelado'),
    'outstanding', (select coalesce(sum(greatest(total-paid_total,0)),0) from selected where status <> 'cancelado'),
    'collected', (select coalesce(sum(amount) filter(where amount>0 and method <> 'Bono'),0) from payments) + (select coalesce(sum(sale_price),0) from public.gift_vouchers where created_at >= (p_from::timestamp at time zone 'America/Bogota') and created_at < (p_until::timestamp at time zone 'America/Bogota')),
    'refunded', (select coalesce(-sum(amount) filter(where amount<0 and method <> 'Bono'),0) from payments),
    'cash', (select coalesce(sum(amount) filter(where method='Efectivo'),0) from payments) + (select coalesce(sum(sale_price),0) from public.gift_vouchers where payment_method='Efectivo' and created_at >= (p_from::timestamp at time zone 'America/Bogota') and created_at < (p_until::timestamp at time zone 'America/Bogota')),
    'transfer', (select coalesce(sum(amount) filter(where method='Transferencia'),0) from payments) + (select coalesce(sum(sale_price),0) from public.gift_vouchers where payment_method='Transferencia' and created_at >= (p_from::timestamp at time zone 'America/Bogota') and created_at < (p_until::timestamp at time zone 'America/Bogota')),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('name',service,'count',n) order by n desc),'[]'::jsonb) from (select service,count(*) n from selected where status <> 'cancelado' group by service) s),
    'products', (select coalesce(jsonb_agg(jsonb_build_object('name',name,'quantity',quantity) order by quantity desc,name),'[]'::jsonb) from products),
    'customers', (select count(*) from public.customers),
    'prospects', (select count(*) from public.prospects),
    'reservations', (select count(*) from public.reservations where created_at >= (p_from::timestamp at time zone 'America/Bogota') and created_at < (p_until::timestamp at time zone 'America/Bogota'))
  ) into result;
  return result;
end $$;
revoke all on function public.la_tuba_statistics(date,date) from public, anon;
grant execute on function public.la_tuba_statistics(date,date) to authenticated;
do $$
declare definition text; revised text;
begin
 select pg_get_functiondef('public.record_order_payment(uuid,integer,text,uuid,text)'::regprocedure) into definition;
 revised:=replace(definition, 'if not public.is_la_tuba_admin() then', 'if p_method is null or p_method not in (''Efectivo'',''Transferencia'') then raise exception ''Metodo de pago invalido''; end if; if not public.is_la_tuba_admin() then');
 if revised=definition and position('Metodo de pago invalido' in definition)=0 then raise exception 'No se pudo proteger el registro de pagos'; end if;
 if revised<>definition then execute revised; end if;
end $$;
