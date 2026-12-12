create or replace function public.la_tuba_staff_payment_receipt(p_request_id uuid)
returns table(id uuid, order_number text, amount integer, method text, created_at timestamptz, actor text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if public.la_tuba_staff_role() is distinct from 'caja' then raise exception 'Acceso denegado'; end if;
  return query
    select p.id, o.order_number, p.amount, p.method, p.created_at,
      coalesce(nullif(u.email, ''), 'Usuario no disponible')
    from public.order_payments p
    join public.orders o on o.id = p.order_id and o.business = 'la_tuba'
    left join auth.users u on u.id = p.created_by
    where p.request_id = p_request_id and p.created_by = auth.uid() and p.amount > 0;
end $$;
revoke all on function public.la_tuba_staff_payment_receipt(uuid) from public, anon;
grant execute on function public.la_tuba_staff_payment_receipt(uuid) to authenticated;
