-- Run in Supabase Dashboard → SQL Editor (after lobbies.sql)

alter table public.lobbies
  add column if not exists current_round integer not null default 0,
  add column if not exists game_phase text not null default 'playing';

alter table public.lobbies
  drop constraint if exists lobbies_game_phase_check;

alter table public.lobbies
  add constraint lobbies_game_phase_check
  check (game_phase in ('playing', 'finished'));

create table if not exists public.lobby_round_guesses (
  lobby_code text not null references public.lobbies (code) on delete cascade,
  round_index integer not null check (round_index >= 0),
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  guess_lat double precision null,
  guess_lng double precision null,
  points integer not null default 0,
  distance_m double precision null,
  submitted_at timestamptz not null default now(),
  primary key (lobby_code, round_index, user_id)
);

alter table public.lobby_round_guesses enable row level security;

grant select, insert, update, delete on table public.lobby_round_guesses to authenticated;

create policy "Players can read round guesses"
  on public.lobby_round_guesses
  for select
  to authenticated
  using (true);

create policy "Players can submit their own guess"
  on public.lobby_round_guesses
  for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "Players can update their own guess"
  on public.lobby_round_guesses
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Host can clear round guesses for rematch" on public.lobby_round_guesses;

create policy "Host can clear round guesses for rematch"
  on public.lobby_round_guesses
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.lobbies as lobby
      where lobby.code = lobby_code
        and lobby.host_id = auth.uid()
    )
  );

alter table public.lobby_round_guesses replica identity full;