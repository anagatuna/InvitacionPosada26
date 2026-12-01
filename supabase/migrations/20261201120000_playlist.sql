-- Última copia de la playlist, para mostrarla siempre aunque Spotify limite las consultas.
-- Una sola fila. Privada: con RLS y sin políticas, solo la usa la función song (service_role).
create table if not exists public.playlist_copia (
  id text primary key check (id = 'lista'),
  data jsonb,
  intento timestamptz not null default '2000-01-01',   -- última vez que se consultó a Spotify
  espera timestamptz not null default '2000-01-01'     -- no consultar antes de esta hora (429)
);
insert into public.playlist_copia (id) values ('lista') on conflict do nothing;
alter table public.playlist_copia enable row level security;
revoke all on public.playlist_copia from anon, authenticated;
grant select, update on public.playlist_copia to service_role;
