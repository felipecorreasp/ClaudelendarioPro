create table if not exists public.user_app_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state_json jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_app_state enable row level security;

drop policy if exists "Users can manage their own app state" on public.user_app_state;
create policy "Users can manage their own app state"
  on public.user_app_state
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  avatar_url text,
  friend_code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  current_streak integer not null default 0,
  best_streak integer not null default 0,
  weekly_study_minutes integer not null default 0,
  last_active_date date,
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists friend_code text,
  add column if not exists last_active_date date;

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'current_streak'
  ) then
    alter table public.profiles add column current_streak integer not null default 0;
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'streak_current'
    ) then
      execute 'update public.profiles set current_streak = greatest(current_streak, coalesce(streak_current, 0))';
    end if;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'best_streak'
  ) then
    alter table public.profiles add column best_streak integer not null default 0;
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'streak_best'
    ) then
      execute 'update public.profiles set best_streak = greatest(best_streak, coalesce(streak_best, 0))';
    end if;
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'weekly_study_minutes'
  ) then
    alter table public.profiles add column weekly_study_minutes integer not null default 0;
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'weekly_minutes'
    ) then
      execute 'update public.profiles set weekly_study_minutes = greatest(weekly_study_minutes, coalesce(weekly_minutes, 0))';
    end if;
  end if;
end $$;

update public.profiles
set friend_code = upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
where friend_code is null or btrim(friend_code) = '';

alter table public.profiles
  alter column friend_code set default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
  alter column friend_code set not null;

create unique index if not exists profiles_friend_code_unique on public.profiles (upper(friend_code));

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  constraint friendships_no_self check (requester_id <> addressee_id)
);

create unique index if not exists friendships_unique_pair
  on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee_status
  on public.friendships (addressee_id, status, created_at desc);
create index if not exists friendships_requester_status
  on public.friendships (requester_id, status);

alter table public.profiles enable row level security;

drop policy if exists "Users can manage their own profile" on public.profiles;
create policy "Users can manage their own profile"
  on public.profiles
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can view friends' profiles" on public.profiles;
create policy "Users can view friends' profiles"
  on public.profiles
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.friendships f
      where f.status = 'accepted'
        and (
          (f.requester_id = auth.uid() and f.addressee_id = profiles.id)
          or (f.addressee_id = auth.uid() and f.requester_id = profiles.id)
        )
    )
    or exists (
      select 1
      from public.friendships f
      where f.status = 'pending'
        and f.requester_id = profiles.id
        and f.addressee_id = auth.uid()
    )
  );

grant select, insert, update on public.profiles to authenticated;

alter table public.friendships enable row level security;

drop policy if exists "Users can view their own friendships" on public.friendships;
create policy "Users can view their own friendships"
  on public.friendships
  for select
  to authenticated
  using (auth.uid() = requester_id or auth.uid() = addressee_id);

drop policy if exists "Users can send friend requests" on public.friendships;
create policy "Users can send friend requests"
  on public.friendships
  for insert
  to authenticated
  with check (auth.uid() = requester_id and requester_id <> addressee_id and status = 'pending');

grant select, insert on public.friendships to authenticated;
revoke update, delete on public.friendships from anon, authenticated;

create or replace function public.find_profile_by_friend_code(target_code text)
returns table (id uuid, display_name text, avatar_url text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and upper(p.friend_code) = upper(trim(target_code))
  limit 1;
$$;

revoke all on function public.find_profile_by_friend_code(text) from public, anon;
grant execute on function public.find_profile_by_friend_code(text) to authenticated;

create or replace function public.sync_study_activity(
  p_current_streak integer,
  p_best_streak integer,
  p_weekly_study_minutes integer,
  p_last_active_date date
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  update public.profiles
  set current_streak = greatest(0, p_current_streak),
      best_streak = greatest(best_streak, greatest(0, p_best_streak)),
      weekly_study_minutes = greatest(0, p_weekly_study_minutes),
      last_active_date = p_last_active_date
  where id = auth.uid();

  if not found then
    raise exception 'No se encontró el perfil autenticado.';
  end if;
end;
$$;

revoke all on function public.sync_study_activity(integer, integer, integer, date) from public, anon;
grant execute on function public.sync_study_activity(integer, integer, integer, date) to authenticated;

create or replace function public.respond_to_friend_request(request_id uuid, accept boolean)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.friendships
  set status = case when accept then 'accepted' else 'rejected' end
  where id = request_id
    and addressee_id = auth.uid()
    and status = 'pending';
  return found;
end;
$$;

revoke all on function public.respond_to_friend_request(uuid, boolean) from public, anon;
grant execute on function public.respond_to_friend_request(uuid, boolean) to authenticated;
