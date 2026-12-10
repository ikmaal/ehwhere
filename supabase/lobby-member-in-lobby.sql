-- Run once in Supabase SQL Editor (after lobby-member-rejoin.sql).
-- Tracks who is on the lobby screen vs still in the game UI (e.g. results).

alter table public.lobby_members
  add column if not exists in_lobby boolean not null default true;

comment on column public.lobby_members.in_lobby is
  'True when the member is on the lobby screen; false while they are in /game.';