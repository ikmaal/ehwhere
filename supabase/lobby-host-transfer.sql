-- Run once in Supabase SQL Editor (after lobby-member-in-lobby.sql).
-- When someone leaves a waiting lobby: soft-leave (in_lobby = false), transfer host if needed, delete empty lobbies.

create or replace function public.leave_waiting_lobby(p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_lobby record;
  v_successor uuid;
  v_active integer;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select *
  into v_lobby
  from public.lobbies
  where code = p_code
  for update;

  if not found then
    return;
  end if;

  if v_lobby.status <> 'waiting' then
    raise exception 'Lobby is not in waiting status';
  end if;

  if not exists (
    select 1
    from public.lobby_members
    where lobby_code = p_code and user_id = v_uid
  ) then
    return;
  end if;

  update public.lobby_members
  set in_lobby = false, is_host = false
  where lobby_code = p_code and user_id = v_uid;

  if v_lobby.host_id = v_uid then
    select lm.user_id
    into v_successor
    from public.lobby_members as lm
    where lm.lobby_code = p_code
      and lm.user_id <> v_uid
      and lm.in_lobby = true
    order by lm.joined_at asc
    limit 1;

    if v_successor is null then
      select lm.user_id
      into v_successor
      from public.lobby_members as lm
      where lm.lobby_code = p_code and lm.user_id <> v_uid
      order by lm.joined_at asc
      limit 1;
    end if;

    if v_successor is not null then
      update public.lobbies
      set host_id = v_successor
      where code = p_code;

      update public.lobby_members
      set is_host = true
      where lobby_code = p_code and user_id = v_successor;
    end if;
  end if;

  select count(*)::integer
  into v_active
  from public.lobby_members
  where lobby_code = p_code and in_lobby = true;

  if v_active = 0 then
    delete from public.lobbies where code = p_code;
  end if;
end;
$$;

revoke all on function public.leave_waiting_lobby(text) from public;
grant execute on function public.leave_waiting_lobby(text) to authenticated;