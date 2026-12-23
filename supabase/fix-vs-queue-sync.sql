-- Re-run if the waiting player stays on "Finding a player" after a match is made.
-- 1) Fresh reads from get_vs_queue_status
-- 2) Realtime payloads for vs_queue updates

create or replace function public.get_vs_queue_status()
returns jsonb
language plpgsql
security definer
volatile
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.vs_queue%rowtype;
  v_elo integer;
  v_opp_id uuid;
  v_opp_name text;
  v_opp_avatar text;
  v_opp_elo integer;
  v_is_host boolean;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  perform public.ensure_player_elo(v_uid);
  select pe.elo into v_elo from public.player_elo pe where pe.user_id = v_uid;

  select * into v_row from public.vs_queue where user_id = v_uid;
  if not found then
    return jsonb_build_object('status', 'idle', 'your_elo', coalesce(v_elo, 1000));
  end if;

  if v_row.matched_lobby_code is null then
    return jsonb_build_object('status', 'waiting', 'your_elo', coalesce(v_elo, 1000));
  end if;

  select exists (
    select 1
    from public.lobby_members m
    where m.lobby_code = v_row.matched_lobby_code
      and m.user_id = v_uid
      and m.is_host
  ) into v_is_host;

  select m.user_id, m.display_name, m.avatar_url
  into v_opp_id, v_opp_name, v_opp_avatar
  from public.lobby_members m
  where m.lobby_code = v_row.matched_lobby_code
    and m.user_id <> v_uid
  limit 1;

  if v_opp_id is not null then
    perform public.ensure_player_elo(v_opp_id);
    select pe.elo into v_opp_elo from public.player_elo pe where pe.user_id = v_opp_id;
  end if;

  return jsonb_build_object(
    'status', 'matched',
    'lobby_code', v_row.matched_lobby_code,
    'is_host', coalesce(v_is_host, false),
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

alter table public.vs_queue replica identity full;

do $$
begin
  alter publication supabase_realtime add table public.vs_queue;
exception
  when duplicate_object then
    null;
end $$;