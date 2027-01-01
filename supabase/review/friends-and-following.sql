-- Archivo histórico. Usar supabase/migrations/20261231000100_friends_and_account_security.sql.
-- Propuesta para revisión. Requiere public.profiles y public.friendships de supabase/schema.sql.
-- Aplicar junto con el cambio de cliente que use get_friend_directory y get_shared_friend_progress.
-- La aplicación actual aún consulta profiles directamente para mostrar datos de otras personas.
-- El respaldo privado de cuenta (public.user_app_state) queda fuera de esta propuesta.

begin;

create table public.friend_progress_sharing (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  audience text not null default 'private' check (audience in ('private', 'friends', 'followers'))
);

alter table public.friend_progress_sharing enable row level security;
revoke all on public.friend_progress_sharing from public, anon, authenticated;
grant select, insert, update on public.friend_progress_sharing to authenticated;

create policy "Read own sharing preference" on public.friend_progress_sharing
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Set own sharing preference" on public.friend_progress_sharing
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Change own sharing preference" on public.friend_progress_sharing
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table public.friend_follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followed_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create index friend_follows_by_followed on public.friend_follows (followed_id, follower_id);
alter table public.friend_follows enable row level security;
revoke all on public.friend_follows from public, anon, authenticated;
grant select, delete on public.friend_follows to authenticated;

create policy "Read own follows" on public.friend_follows
  for select to authenticated
  using ((select auth.uid()) in (follower_id, followed_id));
create policy "Stop following" on public.friend_follows
  for delete to authenticated using (follower_id = (select auth.uid()));

-- El código exacto es el único punto de entrada para seguir una cuenta. El seguidor
-- se deriva de la sesión. Seguir no cambia la preferencia de visibilidad del destinatario.
create function public.follow_by_friend_code(target_code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  target uuid;
begin
  if actor is null or nullif(btrim(target_code), '') is null then
    return false;
  end if;

  select p.id into target
  from public.profiles p
  where upper(p.friend_code) = upper(btrim(target_code))
    and p.id <> actor;

  if target is null then
    return false;
  end if;

  insert into public.friend_follows (follower_id, followed_id)
  values (actor, target)
  on conflict (follower_id, followed_id) do nothing;
  return true;
end;
$$;

-- Conserva las solicitudes y su aceptación del esquema existente. Esta RPC
-- permite retirar una amistad sin borrar su fila. La fila queda en estado rejected.
create function public.end_friendship(friendship_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.friendships f
  set status = 'rejected'
  where f.id = friendship_id
    and f.status = 'accepted'
    and auth.uid() in (f.requester_id, f.addressee_id);
  return found;
end;
$$;

-- El listado de identidad permite identificar a amistades y solicitudes recibidas.
-- Nunca devuelve códigos de amigo, correo, métricas ni la fecha de última actividad.
create function public.get_friend_directory()
returns table (id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = ''
as $$
  with viewer as (select auth.uid() as id)
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  cross join viewer v
  where v.id is not null
    and exists (
      select 1
      from public.friendships f
      where (f.addressee_id = v.id and f.requester_id = p.id and f.status in ('pending', 'accepted'))
        or (f.requester_id = v.id and f.addressee_id = p.id and f.status = 'accepted')
    );
$$;

-- Sin preferencia explícita no se comparte progreso. La audiencia «followers»
-- admite amistades aceptadas y seguidores. Una solicitud pendiente no concede acceso.
create function public.get_shared_friend_progress()
returns table (
  id uuid, display_name text, avatar_url text,
  current_streak integer, best_streak integer, weekly_study_minutes integer
)
language sql
stable
security definer
set search_path = ''
as $$
  with viewer as (select auth.uid() as id)
  select p.id, p.display_name, p.avatar_url, p.current_streak, p.best_streak, p.weekly_study_minutes
  from public.friend_progress_sharing s
  join public.profiles p on p.id = s.user_id
  cross join viewer v
  where v.id is not null
    and p.id <> v.id
    and s.audience in ('friends', 'followers')
    and (
      exists (
        select 1
        from public.friendships f
        where f.status = 'accepted'
          and ((f.requester_id = v.id and f.addressee_id = p.id)
            or (f.addressee_id = v.id and f.requester_id = p.id))
      )
      or (s.audience = 'followers' and exists (
        select 1
        from public.friend_follows f
        where f.follower_id = v.id and f.followed_id = p.id
      ))
    );
$$;

revoke all on function public.follow_by_friend_code(text), public.end_friendship(uuid),
  public.get_friend_directory(), public.get_shared_friend_progress() from public, anon, authenticated;
grant execute on function public.follow_by_friend_code(text), public.end_friendship(uuid),
  public.get_friend_directory(), public.get_shared_friend_progress() to authenticated;

-- El acceso directo al perfil propio conserva la política que ya existe.
-- La política anterior dejaba leer toda la fila de una amistad y del remitente
-- de una solicitud pendiente. El acceso ajeno pasa a las RPC anteriores.
alter policy "Users can view friends' profiles" on public.profiles
  using (id = (select auth.uid()));

commit;

-- Pruebas de aprobación en una instancia de prueba con tres cuentas:
-- 1. Anónimo sin acceso a tablas/RPC y tercero sin acceso a respaldos o perfiles ajenos.
-- 2. Solicitud pendiente: el destinatario ve identidad y no ve progreso por esa solicitud.
-- 3. Amistad aceptada: sin preferencia o en private no hay progreso; friends lo habilita.
-- 4. Seguidor: followers lo habilita; friends no, salvo que también sean amistades.
-- 5. Cambiar a private revoca el progreso; dejar de seguir retira el acceso por seguimiento.
-- 6. Un tercero no puede escribir preferencias ajenas, terminar una amistad ajena ni
-- insertar un seguimiento en nombre de otra cuenta.
