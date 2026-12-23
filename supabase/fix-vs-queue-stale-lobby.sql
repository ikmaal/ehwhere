-- Re-run in Supabase SQL Editor if join_vs_queue says
-- "Finish your current game before joining VS matchmaking"
-- after you already left a game. Updates join_vs_queue cleanup only.

create or replace function public.join_vs_queue(
  p_display_name text,
  p_avatar_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_elo integer;
  v_opponent public.vs_queue%rowtype;
  v_code text;
  v_host_id uuid;
  v_guest_id uuid;
  v_opp_id uuid;
  v_opp_name text;
  v_opp_avatar text;
  v_opp_elo integer;
  v_is_host boolean;
  v_existing public.vs_queue%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if coalesce(trim(p_display_name), '') = '' then
    raise exception 'Display name required';
  end if;

  delete from public.vs_queue q
  where q.user_id = v_uid
    and q.matched_lobby_code is not null
    and exists (
      select 1
      from public.lobbies l
      where l.code = q.matched_lobby_code
        and (
          l.game_phase = 'finished'
          or (l.status = 'waiting' and l.match_kind = 'vs')
        )
    );

  update public.lobbies l
  set game_phase = 'finished'
  from public.lobby_members m
  where m.lobby_code = l.code
    and m.user_id = v_uid
    and l.match_kind = 'vs'
    and l.status = 'playing'
    and l.game_phase is distinct from 'finished';

  update public.lobby_members m
  set in_lobby = true,
      is_ready = false
  from public.lobbies l
  where m.lobby_code = l.code
    and m.user_id = v_uid
    and l.match_kind = 'custom'
    and l.status = 'playing'
    and l.game_phase is distinct from 'finished';

  update public.lobbies l
  set game_phase = 'finished'
  from public.lobby_members m
  where m.lobby_code = l.code
    and m.user_id = v_uid
    and l.match_kind = 'custom'
    and l.status = 'playing'
    and l.game_phase is distinct from 'finished'
    and coalesce(l.started_at, l.created_at) < now() - interval '2 hours';

  if exists (
    select 1
    from public.lobby_members m
    join public.lobbies l on l.code = m.lobby_code
    where m.user_id = v_uid
      and l.match_kind = 'vs'
      and l.status = 'playing'
      and l.game_phase is distinct from 'finished'
      and m.in_lobby = false
      and coalesce(l.started_at, now()) > now() - interval '20 minutes'
      and exists (
        select 1
        from public.lobby_members m2
        where m2.lobby_code = l.code
          and m2.user_id <> v_uid
          and m2.in_lobby = false
      )
  ) then
    raise exception 'Finish your current ranked match before joining matchmaking';
  end if;

  perform public.ensure_player_elo(v_uid);
  select pe.elo into v_elo from public.player_elo pe where pe.user_id = v_uid;

  select * into v_existing from public.vs_queue where user_id = v_uid;
  if found then
    if v_existing.matched_lobby_code is not null then
      return public.get_vs_queue_status();
    end if;
    update public.vs_queue
    set display_name = trim(p_display_name),
        avatar_url = nullif(trim(p_avatar_url), '')
    where user_id = v_uid;
    return jsonb_build_object('status', 'waiting', 'your_elo', coalesce(v_elo, 1000));
  end if;

  delete from public.vs_queue q
  where q.matched_lobby_code is null
    and q.joined_at < now() - interval '2 minutes';

  select * into v_opponent
  from public.vs_queue q
  where q.user_id <> v_uid
    and q.matched_lobby_code is null
    and q.joined_at >= now() - interval '2 minutes'
  order by q.joined_at asc
  limit 1
  for update skip locked;

  if not found then
    insert into public.vs_queue (user_id, display_name, avatar_url)
    values (v_uid, trim(p_display_name), nullif(trim(p_avatar_url), ''));
    return jsonb_build_object('status', 'waiting', 'your_elo', coalesce(v_elo, 1000));
  end if;

  v_code := public.generate_vs_lobby_code();
  v_host_id := v_opponent.user_id;
  v_guest_id := v_uid;

  insert into public.lobbies (
    code, host_id, game_mode, rounds, time_minutes, status, match_kind
  ) values (
    v_code, v_host_id, 'Classic', 5, 1, 'waiting', 'vs'
  );

  insert into public.lobby_members (lobby_code, user_id, display_name, avatar_url, is_host, in_lobby, is_ready)
  values (
    v_code, v_host_id,
    coalesce(nullif(trim(v_opponent.display_name), ''), 'Player'),
    v_opponent.avatar_url, true, true, false
  );

  insert into public.lobby_members (lobby_code, user_id, display_name, avatar_url, is_host, in_lobby, is_ready)
  values (
    v_code, v_guest_id, trim(p_display_name), nullif(trim(p_avatar_url), ''),
    false, true, false
  );

  update public.vs_queue set matched_lobby_code = v_code where user_id in (v_host_id, v_guest_id);

  v_is_host := (v_uid = v_host_id);

  if v_is_host then
    v_opp_id := v_guest_id;
    v_opp_name := trim(p_display_name);
    v_opp_avatar := nullif(trim(p_avatar_url), '');
  else
    v_opp_id := v_host_id;
    v_opp_name := coalesce(nullif(trim(v_opponent.display_name), ''), 'Player');
    v_opp_avatar := v_opponent.avatar_url;
  end if;

  perform public.ensure_player_elo(v_opp_id);
  select pe.elo into v_opp_elo from public.player_elo pe where pe.user_id = v_opp_id;

  return jsonb_build_object(
    'status', 'matched',
    'lobby_code', v_code,
    'is_host', v_is_host,
    'your_elo', coalesce(v_elo, 1000),
    'opponent', jsonb_build_object(
      'user_id', v_opp_id,
      'display_name', coalesce(v_opp_name, 'Player'),
      'avatar_url', v_opp_avatar,
      'elo', coalesce(v_opp_elo, 1000)
    )
  );
end;
$$;

revoke all on function public.join_vs_queue(text, text) from public;
grant execute on function public.join_vs_queue(text, text) to authenticated;