-- Requires the existing profiles, friendships and user_app_state schema.
-- Compatible with an instance that already ran supabase/review/friends-and-following.sql.
begin;

create table if not exists public.friend_progress_sharing (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  audience text not null default 'private' check (audience in ('private', 'friends', 'followers'))
);

alter table public.friend_progress_sharing enable row level security;
revoke all on public.friend_progress_sharing from public, anon, authenticated;
grant select, insert, update on public.friend_progress_sharing to authenticated;

drop policy if exists "Read own sharing preference" on public.friend_progress_sharing;
create policy "Read own sharing preference" on public.friend_progress_sharing
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "Set own sharing preference" on public.friend_progress_sharing;
create policy "Set own sharing preference" on public.friend_progress_sharing
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "Change own sharing preference" on public.friend_progress_sharing;
create policy "Change own sharing preference" on public.friend_progress_sharing
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table if not exists public.friend_follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followed_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);

create index if not exists friend_follows_by_followed on public.friend_follows (followed_id, follower_id);
alter table public.friend_follows enable row level security;
revoke all on public.friend_follows from public, anon, authenticated;
grant select, delete on public.friend_follows to authenticated;

drop policy if exists "Read own follows" on public.friend_follows;
create policy "Read own follows" on public.friend_follows
  for select to authenticated
  using ((select auth.uid()) in (follower_id, followed_id));
drop policy if exists "Stop following" on public.friend_follows;
create policy "Stop following" on public.friend_follows
  for delete to authenticated using (follower_id = (select auth.uid()));

-- El código exacto es el único punto de entrada para seguir una cuenta. El seguidor
-- se deriva de la sesión. Seguir no cambia la preferencia de visibilidad del destinatario.
create or replace function public.follow_by_friend_code(target_code text)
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
create or replace function public.end_friendship(friendship_id uuid)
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
create or replace function public.get_friend_directory()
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
create or replace function public.get_shared_friend_progress()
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
  select p.id, p.display_name, p.avatar_url, null::integer, null::integer, null::integer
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

alter table public.profiles enable row level security;
drop policy if exists "Ver perfiles publicos" on public.profiles;
drop policy if exists "profiles_select_authenticated" on public.profiles;
drop policy if exists "Users can view friends' profiles" on public.profiles;
drop policy if exists "Users can manage their own profile" on public.profiles;
create policy "Users can manage their own profile" on public.profiles
  for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists "Profiles are private outside RPCs" on public.profiles;
create policy "Profiles are private outside RPCs" on public.profiles as restrictive
  for all to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke all on public.profiles from public, anon, authenticated;
-- Remove legacy column grants too. Revoking a table-level grant does not remove them.
do $$
declare
  profile_columns text;
begin
  select string_agg(quote_ident(attname), ', ' order by attnum) into profile_columns
  from pg_catalog.pg_attribute
  where attrelid = 'public.profiles'::regclass and attnum > 0 and not attisdropped;
  execute 'revoke all (' || profile_columns || ') on public.profiles from public, anon, authenticated';
end;
$$;
grant select on public.profiles to authenticated;
grant insert (id, display_name, avatar_url), update (id, display_name, avatar_url) on public.profiles to authenticated;

-- Local study history is user-controlled. Preserve its private backup and old profile
-- columns, but remove the untrusted writer and return NULL metrics in the social RPC.
drop function if exists public.sync_study_activity(integer, integer, integer, date);

alter table public.friendships enable row level security;
revoke all on public.friendships from public, anon, authenticated;
grant select, insert (requester_id, addressee_id) on public.friendships to authenticated;
drop policy if exists "Users can view their own friendships" on public.friendships;
create policy "Users can view their own friendships" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
drop policy if exists "Friendships are private outside RPCs" on public.friendships;
create policy "Friendships are private outside RPCs" on public.friendships as restrictive for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
drop policy if exists "Users can send friend requests" on public.friendships;
create policy "Users can send friend requests" on public.friendships for insert to authenticated
  with check (requester_id = (select auth.uid()) and requester_id <> addressee_id and status = 'pending');
drop policy if exists "Friendship inserts must be pending" on public.friendships;
create policy "Friendship inserts must be pending" on public.friendships as restrictive for insert to authenticated
  with check (requester_id = (select auth.uid()) and requester_id <> addressee_id and status = 'pending');

-- The lookup and response RPCs are part of the same client contract.
create or replace function public.find_profile_by_friend_code(target_code text)
returns table (id uuid, display_name text, avatar_url text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.display_name, p.avatar_url from public.profiles p
  where (select auth.uid()) is not null and p.id <> (select auth.uid())
    and upper(p.friend_code) = upper(btrim(target_code))
  limit 1;
$$;

create or replace function public.respond_to_friend_request(request_id uuid, accept boolean)
returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.friendships f
  set status = case when accept then 'accepted' else 'rejected' end
  where f.id = request_id and f.addressee_id = (select auth.uid()) and f.status = 'pending' and accept is not null;
  return found;
end;
$$;

-- A refreshed token does not count as a new login. Use the server's Auth session
-- creation time and the session ID in its verified JWT, never a date from the client.
create or replace function public.delete_own_account(expected_user_id uuid, confirmation text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  auth_session_id uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if actor is null or actor is distinct from expected_user_id or confirmation is distinct from 'ELIMINAR' then
    raise exception 'Account deletion was not authorized' using errcode = '42501';
  end if;
  if not exists (
    select 1 from auth.sessions s
    where s.id = auth_session_id and s.user_id = actor
      and s.created_at >= now() - interval '10 minutes'
  ) then
    raise exception 'Recent sign-in required' using errcode = 'PA001';
  end if;
  -- Existing foreign keys cascade into the private backup, profile and social tables.
  delete from auth.users where id = actor;
end;
$$;

revoke all on function public.find_profile_by_friend_code(text), public.respond_to_friend_request(uuid, boolean),
  public.delete_own_account(uuid, text) from public, anon, authenticated;
grant execute on function public.find_profile_by_friend_code(text), public.respond_to_friend_request(uuid, boolean),
  public.delete_own_account(uuid, text) to authenticated;

commit;


