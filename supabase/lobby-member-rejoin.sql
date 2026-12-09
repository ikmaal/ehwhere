-- Run once in Supabase SQL Editor (after lobbies.sql / game.sql).
-- Lets players leave mid-game and rejoin from the next round.

alter table public.lobby_members
  add column if not exists rejoin_from_round integer null;

comment on column public.lobby_members.rejoin_from_round is
  'When set, member skips rounds with index < this value (0-based). Null = active now.';

grant update on table public.lobby_members to authenticated;

drop policy if exists "Users can update their lobby membership" on public.lobby_members;

create policy "Users can update their lobby membership"
  on public.lobby_members
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);