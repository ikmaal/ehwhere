-- Ranked (VS) pause / resume / forfeit (run in Supabase SQL Editor after vs-matchmaking.sql)

alter table public.lobbies
  add column if not exists vs_paused_by_user_id uuid null references auth.users (id) on delete set null;

alter table public.lobbies
  add column if not exists vs_pause_started_at timestamptz null;

alter table public.lobbies
  add column if not exists vs_forfeit_user_id uuid null references auth.users (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Pause VS match (both players see pause; only pauser can resume or forfeit)
-- ---------------------------------------------------------------------------

create or replace function public.pause_vs_match(p_lobby_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(p_lobby_code));
  v_lobby public.lobbies%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_lobby from public.lobbies l where l.code = v_code for update;
  if not found then
    raise exception 'Lobby not found';
  end if;

  if v_lobby.match_kind <> 'vs' then
    raise exception 'Not a VS lobby';
  end if;

  if v_lobby.game_phase <> 'playing' then
    raise exception 'Game not in progress';
  end if;

  if not exists (
    select 1 from public.lobby_members m
    where m.lobby_code = v_code and m.user_id = v_uid
  ) then
    raise exception 'Not a participant';
  end if;

  if v_lobby.vs_paused_by_user_id is not null then
    return;
  end if;

  update public.lobbies
  set
    vs_paused_by_user_id = v_uid,
    vs_pause_started_at = now()
  where code = v_code;
end;
$$;

revoke all on function public.pause_vs_match(text) from public;
grant execute on function public.pause_vs_match(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Resume (pauser only); extend round clock by paused duration
-- ---------------------------------------------------------------------------

create or replace function public.resume_vs_match(p_lobby_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(p_lobby_code));
  v_lobby public.lobbies%rowtype;
  v_pause interval;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_lobby from public.lobbies l where l.code = v_code for update;
  if not found then
    raise exception 'Lobby not found';
  end if;

  if v_lobby.match_kind <> 'vs' then
    raise exception 'Not a VS lobby';
  end if;

  if v_lobby.vs_paused_by_user_id is distinct from v_uid then
    raise exception 'Only the player who paused can resume';
  end if;

  if v_lobby.vs_pause_started_at is null then
    update public.lobbies
    set vs_paused_by_user_id = null
    where code = v_code;
    return;
  end if;

  v_pause := now() - v_lobby.vs_pause_started_at;

  update public.lobbies
  set
    vs_paused_by_user_id = null,
    vs_pause_started_at = null,
    current_round_started_at = coalesce(v_lobby.current_round_started_at, v_lobby.started_at) + v_pause
  where code = v_code;
end;
$$;

revoke all on function public.resume_vs_match(text) from public;
grant execute on function public.resume_vs_match(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Forfeit (pauser only) — opponent wins regardless of score
-- ---------------------------------------------------------------------------

create or replace function public.forfeit_vs_match(p_lobby_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(p_lobby_code));
  v_lobby public.lobbies%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_lobby from public.lobbies l where l.code = v_code for update;
  if not found then
    raise exception 'Lobby not found';
  end if;

  if v_lobby.match_kind <> 'vs' then
    raise exception 'Not a VS lobby';
  end if;

  if v_lobby.game_phase = 'finished' then
    return;
  end if;

  if v_lobby.vs_paused_by_user_id is distinct from v_uid then
    raise exception 'Only the player who paused can forfeit';
  end if;

  if not exists (
    select 1 from public.lobby_members m
    where m.lobby_code = v_code and m.user_id = v_uid
  ) then
    raise exception 'Not a participant';
  end if;

  update public.lobbies
  set
    game_phase = 'finished',
    vs_forfeit_user_id = v_uid,
    vs_paused_by_user_id = null,
    vs_pause_started_at = null
  where code = v_code;
end;
$$;

revoke all on function public.forfeit_vs_match(text) from public;
grant execute on function public.forfeit_vs_match(text) to authenticated;

-- ---------------------------------------------------------------------------
-- ELO: forfeit overrides point totals
-- ---------------------------------------------------------------------------

create or replace function public.apply_vs_elo(p_lobby_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(p_lobby_code));
  v_lobby public.lobbies%rowtype;
  v_member_ids uuid[];
  v_id_a uuid;
  v_id_b uuid;
  v_pts_a bigint;
  v_pts_b bigint;
  v_elo_a integer;
  v_elo_b integer;
  v_exp_a numeric;
  v_exp_b numeric;
  v_score_a numeric;
  v_score_b numeric;
  v_delta_a integer;
  v_delta_b integer;
  v_new_a integer;
  v_new_b integer;
  v_result jsonb;
  v_k constant integer := 32;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select * into v_lobby from public.lobbies l where l.code = v_code;
  if not found then
    raise exception 'Lobby not found';
  end if;

  if v_lobby.match_kind <> 'vs' then
    raise exception 'Not a VS lobby';
  end if;

  if v_lobby.game_phase <> 'finished' then
    raise exception 'Game not finished';
  end if;

  if v_lobby.vs_elo_applied_at is not null then
    return coalesce(v_lobby.vs_elo_result, jsonb_build_object('already_applied', true));
  end if;

  select array_agg(m.user_id order by m.is_host desc, m.joined_at asc)
  into v_member_ids
  from public.lobby_members m
  where m.lobby_code = v_code;

  if coalesce(array_length(v_member_ids, 1), 0) <> 2 then
    raise exception 'VS lobby must have exactly 2 players';
  end if;

  if not (v_uid = any (v_member_ids)) then
    raise exception 'Not a participant';
  end if;

  select
    m.user_id,
    coalesce(sum(g.points), 0)::bigint
  into v_id_a, v_pts_a
  from public.lobby_members m
  left join public.lobby_round_guesses g
    on g.lobby_code = m.lobby_code and g.user_id = m.user_id
  where m.lobby_code = v_code and m.user_id = v_member_ids[1]
  group by m.user_id;

  select
    m.user_id,
    coalesce(sum(g.points), 0)::bigint
  into v_id_b, v_pts_b
  from public.lobby_members m
  left join public.lobby_round_guesses g
    on g.lobby_code = m.lobby_code and g.user_id = m.user_id
  where m.lobby_code = v_code and m.user_id = v_member_ids[2]
  group by m.user_id;

  perform public.ensure_player_elo(v_id_a);
  perform public.ensure_player_elo(v_id_b);

  select pe.elo into v_elo_a from public.player_elo pe where pe.user_id = v_id_a;
  select pe.elo into v_elo_b from public.player_elo pe where pe.user_id = v_id_b;

  if v_lobby.vs_forfeit_user_id is not null then
    if v_lobby.vs_forfeit_user_id = v_id_a then
      v_score_a := 0;
      v_score_b := 1;
    elsif v_lobby.vs_forfeit_user_id = v_id_b then
      v_score_a := 1;
      v_score_b := 0;
    else
      raise exception 'Invalid forfeit user';
    end if;
  elsif v_pts_a > v_pts_b then
    v_score_a := 1;
    v_score_b := 0;
  elsif v_pts_b > v_pts_a then
    v_score_a := 0;
    v_score_b := 1;
  else
    v_score_a := 0.5;
    v_score_b := 0.5;
  end if;

  v_exp_a := public.elo_expected(v_elo_a, v_elo_b);
  v_exp_b := public.elo_expected(v_elo_b, v_elo_a);

  v_delta_a := round(v_k * (v_score_a - v_exp_a))::integer;
  v_delta_b := round(v_k * (v_score_b - v_exp_b))::integer;

  v_new_a := greatest(0, v_elo_a + v_delta_a);
  v_new_b := greatest(0, v_elo_b + v_delta_b);

  v_result := jsonb_build_object(
    'players', jsonb_build_object(
      v_id_a::text, jsonb_build_object('old', v_elo_a, 'new', v_new_a, 'delta', v_delta_a),
      v_id_b::text, jsonb_build_object('old', v_elo_b, 'new', v_new_b, 'delta', v_delta_b)
    )
  );

  update public.player_elo
  set
    elo = v_new_a,
    games_played = games_played + 1,
    wins = wins + case when v_score_a = 1 then 1 else 0 end,
    losses = losses + case when v_score_a = 0 then 1 else 0 end,
    draws = draws + case when v_score_a = 0.5 then 1 else 0 end,
    updated_at = now()
  where user_id = v_id_a;

  update public.player_elo
  set
    elo = v_new_b,
    games_played = games_played + 1,
    wins = wins + case when v_score_b = 1 then 1 else 0 end,
    losses = losses + case when v_score_b = 0 then 1 else 0 end,
    draws = draws + case when v_score_b = 0.5 then 1 else 0 end,
    updated_at = now()
  where user_id = v_id_b;

  update public.lobbies l
  set vs_elo_applied_at = now(),
      vs_elo_result = v_result
  where l.code = v_code
    and l.vs_elo_applied_at is null;

  if not found then
    select l.vs_elo_result into v_result
    from public.lobbies l
    where l.code = v_code;
    return coalesce(v_result, jsonb_build_object('already_applied', true));
  end if;

  return v_result;
end;
$$;

revoke all on function public.apply_vs_elo(text) from public;
grant execute on function public.apply_vs_elo(text) to authenticated;