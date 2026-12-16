alter table public.reservations alter column reservation_date drop not null;
alter table public.reservations alter column reservation_time drop not null;
alter table public.reservations alter column party_size drop not null;
alter table public.reservations alter column space_type drop not null;
alter table public.reservations add column if not exists admin_request_id uuid unique;

create or replace function public.check_incomplete_reservation()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'confirmada' and (new.reservation_date is null or new.reservation_time is null
    or new.party_size is null or new.space_type is null) then
    raise exception 'Completa la fecha, hora, personas y espacio antes de confirmar';
  end if;
  return new;
end $$;
drop trigger if exists check_incomplete_reservation on public.reservations;
create trigger check_incomplete_reservation before insert or update on public.reservations
  for each row execute function public.check_incomplete_reservation();

create table if not exists public.reservation_menus (
  reservation_id uuid primary key references public.reservations(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  version uuid not null default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  note text not null default '' check (char_length(note) <= 500),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 1 and 30),
  accepting boolean not null default true
);
alter table public.reservation_menus add column if not exists note text not null default '';

create table if not exists public.reservation_menu_choices (
  request_id uuid primary key,
  reservation_id uuid not null references public.reservation_menus(reservation_id) on delete cascade,
  guest_name text not null check (char_length(guest_name) between 2 and 120),
  guest_phone text not null check (guest_phone ~ '^[0-9]{7,15}$'),
  option_name text not null,
  option_price integer check (option_price >= 0),
  menu_version uuid not null,
  option_index integer not null,
  created_at timestamptz not null default now()
);
alter table public.reservation_menu_choices add column if not exists guest_phone text;
create index if not exists reservation_menu_choices_reservation_idx
  on public.reservation_menu_choices(reservation_id, created_at);

alter table public.reservation_menus enable row level security;
alter table public.reservation_menu_choices enable row level security;
revoke all on public.reservation_menus, public.reservation_menu_choices from public, anon, authenticated;
grant select on public.reservation_menus, public.reservation_menu_choices to authenticated;

drop policy if exists reservation_menus_admin_read on public.reservation_menus;
create policy reservation_menus_admin_read on public.reservation_menus for select to authenticated
  using (public.is_la_tuba_admin());
drop policy if exists reservation_menu_choices_admin_read on public.reservation_menu_choices;
create policy reservation_menu_choices_admin_read on public.reservation_menu_choices for select to authenticated
  using (public.is_la_tuba_admin());

create or replace function public.save_reservation_menu(p_reservation_id uuid, p_menu jsonb, p_expected_version uuid)
returns public.reservation_menus language plpgsql security definer set search_path = public as $$
declare
  menu_title text := btrim(coalesce(p_menu->>'title', ''));
  menu_note text := btrim(coalesce(p_menu->>'note', ''));
  menu_options jsonb := p_menu->'options';
  open_for_choices boolean;
  option_data jsonb;
  option_label text;
  option_group text;
  option_price numeric;
  clean_options jsonb := '[]';
  saved public.reservation_menus;
begin
  if not public.is_la_tuba_admin() then raise exception 'Acceso denegado'; end if;
  if char_length(menu_title) not between 1 and 120 or char_length(menu_note) > 500
    or jsonb_typeof(menu_options) is distinct from 'array'
    or jsonb_typeof(p_menu->'accepting') is distinct from 'boolean' then
    raise exception 'Revisa el título y las opciones del menú';
  end if;
  if jsonb_array_length(menu_options) not between 1 and 30 then
    raise exception 'Agrega entre 1 y 30 opciones al menú';
  end if;

  open_for_choices := (p_menu->>'accepting')::boolean;
  for option_data in select value from jsonb_array_elements(menu_options) loop
    option_label := btrim(coalesce(option_data->>'name', ''));
    if jsonb_typeof(option_data->'name') is distinct from 'string'
      or char_length(option_label) not between 1 and 120 then
      raise exception 'Escribe el nombre de cada opción';
    end if;
    option_price := null;
    if option_data->>'price' is not null then
      if jsonb_typeof(option_data->'price') <> 'number' then raise exception 'Precio inválido'; end if;
      option_price := (option_data->>'price')::numeric;
      if option_price < 0 or option_price > 2147483647 or option_price <> trunc(option_price) then
        raise exception 'Precio inválido';
      end if;
    end if;
    option_group := coalesce(option_data->>'group', 'opcion');
    if option_group not in ('opcion', 'sopa', 'plato', 'incluido', 'adicional') then raise exception 'Grupo de menú inválido'; end if;
    clean_options := clean_options || jsonb_build_array(jsonb_build_object('name', option_label, 'price', option_price::integer, 'group', option_group));
  end loop;

  perform 1 from public.reservations r where r.id = p_reservation_id for update;
  if not found then raise exception 'Reserva no encontrada'; end if;
  select * into saved from public.reservation_menus m where m.reservation_id = p_reservation_id;
  if saved.title = menu_title and saved.note = menu_note and saved.options = clean_options and saved.accepting = open_for_choices then
    return saved;
  end if;
  if saved.version is distinct from p_expected_version then
    raise exception 'El menú cambió. Vuelve a abrir la reserva antes de editarlo';
  end if;

  insert into public.reservation_menus(reservation_id, title, note, options, accepting)
    values (p_reservation_id, menu_title, menu_note, clean_options, open_for_choices)
  on conflict (reservation_id) do update
    set title = excluded.title, note = excluded.note, options = excluded.options, accepting = excluded.accepting, version = gen_random_uuid()
  returning * into saved;
  return saved;
end $$;

create or replace function public.create_admin_reservation(p_reservation jsonb, p_menu jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare reservation uuid; request_key uuid := (p_reservation->>'requestId')::uuid;
begin
  if not public.is_la_tuba_admin() then raise exception 'Acceso denegado'; end if;
  if request_key is null then raise exception 'Actualiza la página e intenta de nuevo'; end if;
  perform pg_advisory_xact_lock(hashtext(request_key::text));
  select id into reservation from public.reservations where admin_request_id = request_key;
  if reservation is null then
    insert into public.reservations(customer_name, phone, reservation_date, reservation_time, party_size, space_type, requested_tables, notes, admin_request_id)
    values (coalesce(nullif(btrim(p_reservation->>'name'), ''), 'Cliente general'),
      coalesce(nullif(btrim(p_reservation->>'phone'), ''), ''), null, null, null, null, null,
      nullif(btrim(p_reservation->>'notes'), ''), request_key) returning id into reservation;
  end if;
  if p_menu is not null and p_menu <> 'null'::jsonb and not exists (
    select 1 from public.reservation_menus m where m.reservation_id = reservation
  ) then
    perform public.save_reservation_menu(reservation, p_menu, null);
  end if;
  return reservation;
end $$;

create or replace function public.complete_admin_reservation(p_id uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare r public.reservations; settings public.reservation_settings; day date; clock time; people integer; space text; phone text; name text;
begin
  if not public.is_la_tuba_admin() then raise exception 'Acceso denegado'; end if;
  perform pg_advisory_xact_lock(hashtext('la_tuba_reservations'));
  select * into r from public.reservations where id = p_id for update;
  if not found or (r.reservation_date is not null and r.reservation_time is not null and r.party_size is not null and r.space_type is not null) or r.status <> 'pendiente' then raise exception 'Esta reserva ya está completa o no está pendiente'; end if;
  day := (p_data->>'date')::date; clock := (p_data->>'time')::time;
  people := (p_data->>'people')::integer; space := p_data->>'space';
  name := coalesce(nullif(btrim(p_data->>'name'), ''), 'Cliente general');
  phone := regexp_replace(coalesce(p_data->>'phone', ''), '\D', '', 'g');
  if length(name) > 120 or (phone <> '' and length(phone) not between 7 and 15) then raise exception 'Revisa el nombre y celular'; end if;
  if day is null or day > (now() at time zone 'America/Bogota')::date + 90 or not exists (
    select 1 from public.get_reservation_slots(day, day, people, space) s where s.slot::time = clock
  ) then raise exception 'La fecha u hora ya no está disponible'; end if;
  select * into settings from public.reservation_settings where id = 1;
  update public.reservations set customer_name = name, phone = phone, reservation_date = day,
    reservation_time = clock, party_size = people, space_type = space,
    requested_tables = case when space = 'mesas' then ceil(people::numeric / settings.seats_per_table)::integer else null end,
    duration_minutes = settings.duration_minutes, updated_at = now() where id = p_id;
end $$;

create or replace function public.get_reservation_menu(p_token uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'title', m.title, 'note', m.note, 'options', m.options, 'version', m.version,
    'reservation_date', r.reservation_date, 'reservation_time', r.reservation_time
  )
  from public.reservation_menus m
  join public.reservations r on r.id = m.reservation_id
  where m.token = p_token and m.accepting and r.status <> 'cancelada';
$$;

drop function if exists public.submit_reservation_menu_choice(uuid,uuid,integer,text,uuid);
create or replace function public.submit_reservation_menu_choice(
  p_token uuid, p_version uuid, p_option_index integer, p_guest_name text, p_guest_phone text, p_request_id uuid
)
returns void language plpgsql security definer set search_path = public as $$
declare
  reservation public.reservations;
  menu public.reservation_menus;
  previous_choice public.reservation_menu_choices;
  guest text := btrim(coalesce(p_guest_name, ''));
  phone text := regexp_replace(coalesce(p_guest_phone, ''), '\D', '', 'g');
  selected_option jsonb;
begin
  if char_length(guest) not between 2 and 120 then raise exception 'Escribe un nombre válido'; end if;
  if length(phone) not between 7 and 15 then raise exception 'Escribe un celular válido'; end if;
  if p_request_id is null then raise exception 'Actualiza la página e intenta de nuevo'; end if;

  select r.* into reservation from public.reservation_menus m
    join public.reservations r on r.id = m.reservation_id where m.token = p_token for update of r;
  if not found then raise exception 'El menú ya no está disponible' using errcode = 'PT404'; end if;
  select * into menu from public.reservation_menus m where m.reservation_id = reservation.id;

  select * into previous_choice from public.reservation_menu_choices c where c.request_id = p_request_id;
  if found then
    if previous_choice.reservation_id = reservation.id and previous_choice.guest_name = guest and previous_choice.guest_phone = phone
      and previous_choice.menu_version = p_version and previous_choice.option_index = p_option_index then
      return;
    end if;
    raise exception 'La selección ya fue enviada con otros datos';
  end if;
  if reservation.status = 'cancelada' or not menu.accepting then
    raise exception 'El menú ya no está disponible' using errcode = 'PT404';
  end if;
  if menu.version is distinct from p_version then
    raise exception 'El menú cambió. Revisa las opciones actualizadas' using errcode = 'PT409';
  end if;
  if exists (select 1 from jsonb_array_elements(menu.options) o where coalesce(o->>'group', 'opcion') <> 'opcion') then
    raise exception 'Actualiza la página para elegir el menú completo' using errcode = 'PT409';
  end if;
  if p_option_index is null or p_option_index < 0 or p_option_index >= jsonb_array_length(menu.options) then
    raise exception 'Elige una opción del menú';
  end if;
  selected_option := menu.options->p_option_index;
  insert into public.reservation_menu_choices(request_id, reservation_id, guest_name, guest_phone, option_name, option_price, menu_version, option_index)
    values (p_request_id, reservation.id, guest, phone, selected_option->>'name', (selected_option->>'price')::integer, menu.version, p_option_index);
end $$;

revoke all on function public.save_reservation_menu(uuid,jsonb,uuid), public.create_admin_reservation(jsonb,jsonb),
  public.complete_admin_reservation(uuid,jsonb), public.get_reservation_menu(uuid), public.submit_reservation_menu_choice(uuid,uuid,integer,text,text,uuid)
  from public, anon, authenticated;
grant execute on function public.save_reservation_menu(uuid,jsonb,uuid), public.create_admin_reservation(jsonb,jsonb), public.complete_admin_reservation(uuid,jsonb) to authenticated;
grant execute on function public.get_reservation_menu(uuid), public.submit_reservation_menu_choice(uuid,uuid,integer,text,text,uuid) to anon, authenticated;
