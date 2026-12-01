create table if not exists public.la_tuba_staff (
 email text primary key check (email = lower(trim(email))),
 role text not null check (role in ('caja','manana','tarde')),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.la_tuba_staff enable row level security;
revoke all on public.la_tuba_staff from public, anon, authenticated;
grant select, insert, update on public.la_tuba_staff to authenticated;
drop policy if exists staff_admin on public.la_tuba_staff;
create policy staff_admin on public.la_tuba_staff for all to authenticated using (public.is_la_tuba_admin()) with check (public.is_la_tuba_admin());
create or replace function public.la_tuba_staff_role() returns text language sql stable security definer set search_path='' as $$
 select role from public.la_tuba_staff where auth.uid() is not null and active and email=lower(auth.jwt()->>'email')
$$;
revoke all on function public.la_tuba_staff_role() from public, anon;
grant execute on function public.la_tuba_staff_role() to authenticated;

create table if not exists public.order_activity (
 id bigint generated always as identity primary key,
 order_id uuid not null references public.orders(id) on delete cascade,
 event text not null, actor text not null, created_at timestamptz not null default now()
);
create index if not exists order_activity_order_idx on public.order_activity(order_id,id);
alter table public.order_activity enable row level security;
revoke all on public.order_activity from public,anon,authenticated;
grant select on public.order_activity to authenticated;
drop policy if exists activity_admin_read on public.order_activity;
create policy activity_admin_read on public.order_activity for select to authenticated using (public.is_la_tuba_admin());
create or replace function public.log_la_tuba_order_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare who text := coalesce(nullif(auth.jwt()->>'email',''),'Sistema'); action text;
begin
 if new.business <> 'la_tuba' then return new; end if;
 if tg_op='INSERT' then
   action := 'Pedido creado';
   if new.channel='web' then who := 'Cliente (web)'; end if;
   insert into public.order_activity(order_id,event,actor) values(new.id,action,who);
 else
   if new.paid_total is distinct from old.paid_total then
     insert into public.order_activity(order_id,event,actor) values(new.id,case when new.paid_total>old.paid_total then 'Cobro registrado' else 'Devolución registrada' end,who);
   end if;
   if new.status is distinct from old.status then
     insert into public.order_activity(order_id,event,actor) values(new.id,'Estado actualizado: ' || replace(new.status,'_',' '),who);
   end if;
   if new.items is distinct from old.items then
     insert into public.order_activity(order_id,event,actor) values(new.id,'Productos actualizados',who);
   end if;
   if (to_jsonb(new)-array['updated_at','paid_total','status','items','status_history']) is distinct from (to_jsonb(old)-array['updated_at','paid_total','status','items','status_history']) then
     insert into public.order_activity(order_id,event,actor) values(new.id,'Datos actualizados',who);
   end if;
 end if;
 return new;
end $$;
revoke all on function public.log_la_tuba_order_activity() from public,anon,authenticated;
drop trigger if exists log_la_tuba_order_activity on public.orders;
create trigger log_la_tuba_order_activity after insert or update on public.orders for each row execute function public.log_la_tuba_order_activity();

create or replace function public.staff_orders() returns table(id uuid, order_number text, service text, table_number text, items jsonb, total integer, paid_total integer, status text, created_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
declare role_name text := public.la_tuba_staff_role();
begin
 if role_name is null then raise exception 'Acceso denegado'; end if;
 return query select o.id,o.order_number,o.service,o.customer->>'mesa',o.items,o.total,o.paid_total,o.status,o.created_at
 from public.orders o where o.business='la_tuba' and (role_name='caja' or o.service='local')
 and o.status <> 'cancelado' and (o.status <> 'entregado' or o.paid_total < o.total) order by o.created_at desc limit 300;
end $$;
revoke all on function public.staff_orders() from public,anon;
grant execute on function public.staff_orders() to authenticated;
create or replace function public.staff_set_order_status(p_id uuid,p_status text) returns void
language plpgsql security definer set search_path='' as $$
declare role_name text := public.la_tuba_staff_role();
begin
 if role_name is null or p_status not in ('preparando','entregado') then raise exception 'Acceso denegado'; end if;
 update public.orders set status=p_status,updated_at=now() where id=p_id and business='la_tuba' and (role_name='caja' or service='local') and status not in ('cancelado','entregado');
 if not found then raise exception 'Pedido no disponible'; end if;
end $$;
revoke all on function public.staff_set_order_status(uuid,text) from public,anon;
grant execute on function public.staff_set_order_status(uuid,text) to authenticated;

create or replace function public.staff_collect_order(p_id uuid,p_amount integer,p_method text,p_request_id uuid) returns void
language plpgsql security definer set search_path='' as $$
declare ord public.orders%rowtype; existing public.order_payments%rowtype;
begin
 if public.la_tuba_staff_role() is distinct from 'caja' then raise exception 'Acceso denegado'; end if;
 if p_request_id is null or p_amount is null or p_amount <= 0 or p_method is null or p_method not in ('Efectivo','Transferencia') then raise exception 'Revisa el cobro'; end if;
 perform pg_advisory_xact_lock(hashtext(p_request_id::text));
 select * into existing from public.order_payments where request_id=p_request_id;
 if found then
   if existing.order_id<>p_id or existing.amount<>p_amount or existing.method<>p_method then raise exception 'Solicitud de cobro reutilizada'; end if;
   return;
 end if;
 select * into ord from public.orders where id=p_id and business='la_tuba' for update;
 if not found or ord.status='cancelado' or ord.paid_total+p_amount>ord.total then raise exception 'El saldo cambió o el pedido no está disponible'; end if;
 insert into public.order_payments(order_id,amount,method,request_id,note) values(p_id,p_amount,p_method,p_request_id,'Cobro de caja');
 update public.orders set paid_total=ord.paid_total+p_amount,payment_method=p_method,status=case when status='no_pagado' and ord.paid_total+p_amount=total then 'pagado' else status end,updated_at=now() where id=p_id;
end $$;
revoke all on function public.staff_collect_order(uuid,integer,text,uuid) from public,anon;
grant execute on function public.staff_collect_order(uuid,integer,text,uuid) to authenticated;
