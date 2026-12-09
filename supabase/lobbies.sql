-- Run in Supabase Dashboard → SQL Editor (after schema.sql)

create table if not exists public.lobbies (
  code text primary key,
  host_id uuid not null references auth.users (id) on delete cascade,
  game_mode text not null default 'Classic',
  rounds smallint not null check (rounds between 1 and 5),
  time_minutes smallint not null check (time_minutes between 1 and 5),
  status text not null default 'waiting' check (status in ('waiting', 'playing')),
  location_ids text[] null,
  created_at timestamptz not null default now(),
  started_at timestamptz null
);

create table if not exists public.lobby_members (
  lobby_code text not null references public.lobbies (code) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text null,
  is_host boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (lobby_code, user_id)
);

alter table public.lobbies enable row level security;
alter table public.lobby_members enable row level security;

grant usage on schema public to anon, authenticated;
grant select, insert, update on table public.lobbies to authenticated;
grant select, insert, delete on table public.lobby_members to authenticated;

create policy "Authenticated users can read lobbies"
  on public.lobbies
  for select
  to authenticated
  using (true);

create policy "Hosts can create lobbies"
  on public.lobbies
  for insert
  to authenticated
  with check (auth.uid() = host_id);

create policy "Hosts can update their lobby"
  on public.lobbies
  for update
  to authenticated
  using (auth.uid() = host_id)
  with check (auth.uid() = host_id);

create policy "Members can read lobby roster"
  on public.lobby_members
  for select
  to authenticated
  using (true);

create or replace function public.lobby_member_count(p_code text)
returns integer
language sql
security definer
stable
set search_path = public
as $$
  select count(*)::integer from public.lobby_members where lobby_code = p_code;
$$;

revoke all on function public.lobby_member_count(text) from public;
grant execute on function public.lobby_member_count(text) to authenticated;

create policy "Users can join waiting lobbies"
  on public.lobby_members
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from public.lobbies as lobby
      where lobby.code = lobby_code
        and lobby.status = 'waiting'
    )
    and (
      (
        is_host is true
        and exists (
          select 1
          from public.lobbies as lobby
          where lobby.code = lobby_code
            and lobby.host_id = auth.uid()
        )
      )
      or (
        coalesce(is_host, false) = false
        and public.lobby_member_count(lobby_code) < 5
      )
    )
  );

create policy "Users can leave a lobby"
  on public.lobby_members
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- Realtime: enable in Database → Publications if tables are not already listed.
alter table public.lobbies replica identity full;
alter table public.lobby_members replica identity full;