-- Registro de respuestas: una fila por participante (la llave primaria impide duplicados).
-- Privada: con RLS y sin políticas, solo la función rsvp (service_role) y el dashboard pueden leerla.
create table if not exists public.respuestas (
  id text primary key,
  nombre text not null,
  asistencia text not null check (asistencia in ('si', 'no')),
  acompanante text not null default '',
  correo text not null,
  mensaje text not null default '',
  pase text not null,
  creado timestamptz not null default now()
);
alter table public.respuestas enable row level security;
revoke all on public.respuestas from anon, authenticated;
grant select, insert, delete on public.respuestas to service_role;
