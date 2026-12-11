-- Run once in Supabase SQL Editor (after lobbies.sql / lobby-member-rejoin.sql).
-- Lobby ready-up before the host can start (or rematch).

alter table public.lobby_members
  add column if not exists is_ready boolean not null default false;

comment on column public.lobby_members.is_ready is
  'True when the player tapped I''m Ready in the lobby for the current waiting/rematch session.';