create table if not exists public.music_requests (
  id bigint generated always as identity primary key,
  song text not null check (length(btrim(song)) between 1 and 120),
  artist text not null default '' check (length(btrim(artist)) <= 120),
  created_at timestamptz not null default now()
);

alter table public.music_requests enable row level security;
revoke all on public.music_requests from public, anon, authenticated;
grant select (id, song, artist) on public.music_requests to anon, authenticated;
grant insert (song, artist) on public.music_requests to anon, authenticated;

drop policy if exists music_requests_read_today on public.music_requests;
create policy music_requests_read_today on public.music_requests
  for select to anon, authenticated
  using (created_at >= date_trunc('day', now(), 'America/Bogota'));

drop policy if exists music_requests_submit on public.music_requests;
create policy music_requests_submit on public.music_requests
  for insert to anon, authenticated with check (true);
