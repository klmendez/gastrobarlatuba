do $$
declare definition text; revised text;
begin
 select pg_get_functiondef('public.quote_order(jsonb)'::regprocedure) into definition;
 revised := replace(definition,
 '''delivery'',shipping,''descuentoTotal'',best,''total'',subtotal+shipping-best',
 '''delivery'',shipping+case when payload->>''servicio''=''domicilio'' then 2000 else 0 end,''desechable'',case when payload->>''servicio''=''domicilio'' then 2000 else 0 end,''descuentoTotal'',best,''total'',subtotal+shipping+case when payload->>''servicio''=''domicilio'' then 2000 else 0 end-best');
 if revised = definition and position('''desechable''' in definition) = 0 then raise exception 'No se pudo configurar el cargo por desechable'; end if;
 if revised <> definition then execute revised; end if;
end $$;
alter table public.orders add column if not exists disposable_fee integer not null default 0 check (disposable_fee >= 0);
create or replace function public.set_new_order_disposable_fee() returns trigger language plpgsql set search_path='' as $$
begin
 new.disposable_fee := case when new.service='domicilio' then 2000 else 0 end;
 return new;
end $$;
drop trigger if exists new_order_disposable_fee on public.orders;
create trigger new_order_disposable_fee before insert on public.orders for each row execute function public.set_new_order_disposable_fee();
grant update (disposable_fee) on public.orders to authenticated;
