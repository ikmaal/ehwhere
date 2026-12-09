-- Run once if hosts cannot delete empty waiting lobbies when leaving the room.

drop policy if exists "Hosts can delete their waiting lobby" on public.lobbies;

create policy "Hosts can delete their waiting lobby"
  on public.lobbies
  for delete
  to authenticated
  using (auth.uid() = host_id and status = 'waiting');

grant delete on table public.lobbies to authenticated;