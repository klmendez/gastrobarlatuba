-- Conserva los estados históricos y evita que los nuevos cobros cambien la preparación.
do $migration$
declare
  routine regprocedure;
  original text;
  changed text;
begin
  foreach routine in array array[
    'public.record_order_payment(uuid,integer,text,uuid,text)'::regprocedure,
    'public.staff_collect_order(uuid,integer,text,uuid)'::regprocedure,
    'public.redeem_gift_voucher(text,uuid,integer,uuid)'::regprocedure,
    'public.reverse_gift_redemption(uuid)'::regprocedure
  ] loop
    original := pg_get_functiondef(routine);
    changed := regexp_replace(original,
      'status=case\s+when status=''no_pagado'' and next_paid=total then ''pagado''\s+when status=''pagado'' and next_paid<total then ''no_pagado''\s+else status\s+end,',
      '', 'g');
    changed := replace(changed, 'status=case when status=''no_pagado'' and ord.paid_total+p_amount=total then ''pagado'' else status end,', '');
    changed := replace(changed, 'status=case when status=''no_pagado'' and paid_total+amount_due=total then ''pagado'' else status end,', '');
    changed := replace(changed, 'status=case when status=''pagado'' then ''no_pagado'' else status end,', '');
    if changed = original and original ~ 'status\s*=\s*case' then
      raise exception 'No se pudo actualizar la rutina %', routine;
    end if;
    if changed <> original then execute changed; end if;
  end loop;
end
$migration$;

create or replace function public.la_tuba_payment_history(p_order_id uuid)
returns table(id uuid, amount integer, method text, created_at timestamptz, note text, actor text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.is_la_tuba_admin(), false) then raise exception 'Acceso denegado'; end if;
  return query
    select p.id, p.amount, p.method, p.created_at, p.note,
      coalesce(nullif(u.email, ''), case when p.created_by is null then 'Sistema' else 'Usuario no disponible' end)
    from public.order_payments p
    join public.orders o on o.id = p.order_id and o.business = 'la_tuba'
    left join auth.users u on u.id = p.created_by
    where p.order_id = p_order_id order by p.created_at, p.id;
end $$;
revoke all on function public.la_tuba_payment_history(uuid) from public, anon;
grant execute on function public.la_tuba_payment_history(uuid) to authenticated;
