alter table public.reservation_menu_choices add column if not exists selections jsonb;

create or replace function public.submit_grouped_reservation_menu_choice(
  p_token uuid, p_version uuid, p_indices integer[], p_guest_name text, p_guest_phone text, p_request_id uuid
) returns void language plpgsql security definer set search_path = public as $$
declare
  reservation public.reservations;
  menu public.reservation_menus;
  previous public.reservation_menu_choices;
  guest text := btrim(coalesce(p_guest_name, ''));
  phone text := regexp_replace(coalesce(p_guest_phone, ''), '\D', '', 'g');
  selection jsonb;
  idx integer;
  group_name text;
  expected_group text;
  selected_count integer;
begin
  if length(guest) not between 2 and 120 or length(phone) not between 7 and 15 or p_request_id is null then
    raise exception 'Revisa el nombre y celular';
  end if;
  select r.* into reservation from public.reservation_menus m join public.reservations r on r.id = m.reservation_id
    where m.token = p_token for update of r;
  if not found then raise exception 'El menú ya no está disponible' using errcode = 'PT404'; end if;
  select * into menu from public.reservation_menus m where m.reservation_id = reservation.id;
  select * into previous from public.reservation_menu_choices c where c.request_id = p_request_id;
  if found then
    if previous.reservation_id = reservation.id and previous.guest_name = guest and previous.guest_phone = phone
      and previous.menu_version = p_version and previous.selections->'indices' = to_jsonb(p_indices) then return; end if;
    raise exception 'La selección ya fue enviada con otros datos';
  end if;
  if reservation.status = 'cancelada' or not menu.accepting then raise exception 'El menú ya no está disponible' using errcode = 'PT404'; end if;
  if menu.version is distinct from p_version then raise exception 'El menú cambió' using errcode = 'PT409'; end if;
  if p_indices is null or cardinality(p_indices) = 0 or cardinality(p_indices) > 30
     or exists (select 1 from unnest(p_indices) n where n is null or n < 0 or n >= jsonb_array_length(menu.options))
     or cardinality(p_indices) <> (select count(distinct n) from unnest(p_indices) n) then
    raise exception 'Revisa las opciones seleccionadas';
  end if;
  foreach expected_group in array array['opcion','sopa','plato'] loop
    if exists (select 1 from jsonb_array_elements(menu.options) o where coalesce(o->>'group','opcion') = expected_group) then
      select count(*) into selected_count from unnest(p_indices) n where coalesce(menu.options->n->>'group','opcion') = expected_group;
      if selected_count <> 1 then raise exception 'Selecciona una opción de cada grupo'; end if;
    end if;
  end loop;
  selection := '[]'::jsonb;
  foreach idx in array p_indices loop
    group_name := coalesce(menu.options->idx->>'group', 'opcion');
    if group_name = 'incluido' then raise exception 'La opción incluida no se selecciona'; end if;
    selection := selection || jsonb_build_array(menu.options->idx);
  end loop;
  insert into public.reservation_menu_choices(request_id, reservation_id, guest_name, guest_phone, option_name, option_price, menu_version, option_index, selections)
    values (p_request_id, reservation.id, guest, phone, selection->0->>'name', (selection->0->>'price')::integer,
      menu.version, p_indices[1], jsonb_build_object('indices', to_jsonb(p_indices), 'options', selection));
end $$;
revoke all on function public.submit_grouped_reservation_menu_choice(uuid,uuid,integer[],text,text,uuid) from public, anon, authenticated;
grant execute on function public.submit_grouped_reservation_menu_choice(uuid,uuid,integer[],text,text,uuid) to anon, authenticated;
