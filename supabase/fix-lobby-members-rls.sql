-- Run once in Supabase Dashboard → SQL Editor if create/join lobby fails with:
-- new row violates row-level security policy for table "lobby_members"

grant usage on schema public to anon, authenticated;
grant select, insert, delete on table public.lobby_members to authenticated;

-- Accurate member count for RLS (avoids subquery visibility edge cases).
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

drop policy if exists "Users can join waiting lobbies" on public.lobby_members;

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

-- Ensure roster reads still work (safe to re-run).
drop policy if exists "Members can read lobby roster" on public.lobby_members;
create policy "Members can read lobby roster"
  on public.lobby_members
  for select
  to authenticated
  using (true);