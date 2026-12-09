-- Run in Supabase Dashboard → SQL Editor (after game.sql)

create table if not exists public.game_history (
  id uuid primary key default gen_random_uuid(),
  lobby_code text not null unique,
  game_mode text not null,
  rounds smallint not null,
  time_minutes smallint not null,
  finished_at timestamptz not null default now()
);

create table if not exists public.game_history_players (
  game_history_id uuid not null references public.game_history (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  total_points integer not null default 0,
  rank smallint not null check (rank >= 1),
  primary key (game_history_id, user_id)
);

create index if not exists game_history_players_user_id_idx
  on public.game_history_players (user_id);

create index if not exists game_history_finished_at_idx
  on public.game_history (finished_at desc);

alter table public.game_history enable row level security;
alter table public.game_history_players enable row level security;

grant select, insert on table public.game_history to authenticated;
grant select, insert on table public.game_history_players to authenticated;

drop policy if exists "Users read games they played" on public.game_history;
create policy "Users read games they played"
  on public.game_history
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.game_history_players as player
      where player.game_history_id = id
        and player.user_id = auth.uid()
    )
  );

drop policy if exists "Users read standings for their games" on public.game_history_players;
create policy "Users read standings for their games"
  on public.game_history_players
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.game_history_players as mine
      where mine.game_history_id = game_history_id
        and mine.user_id = auth.uid()
    )
  );

drop policy if exists "Participants can record finished games" on public.game_history;
create policy "Participants can record finished games"
  on public.game_history
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.lobby_round_guesses as guess
      where guess.lobby_code = lobby_code
        and guess.user_id = auth.uid()
    )
  );

drop policy if exists "Participants can record player standings" on public.game_history_players;
create policy "Participants can record player standings"
  on public.game_history_players
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.game_history as match
      join public.lobby_round_guesses as guess on guess.lobby_code = match.lobby_code
      where match.id = game_history_id
        and guess.user_id = auth.uid()
    )
  );