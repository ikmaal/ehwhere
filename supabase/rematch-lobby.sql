-- Run once in Supabase SQL Editor if starting a new game after game over fails to clear round guesses.

grant delete on table public.lobby_round_guesses to authenticated;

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