-- Run once in Supabase SQL Editor (after game.sql).
-- Shared countdown anchor so rejoining players see the correct time left.

alter table public.lobbies
  add column if not exists current_round_started_at timestamptz null;

comment on column public.lobbies.current_round_started_at is
  'UTC time when the lobby''s current_round began; used for synced round timers.';

update public.lobbies
set current_round_started_at = coalesce(started_at, now())
where status = 'playing'
  and game_phase = 'playing'
  and current_round_started_at is null;