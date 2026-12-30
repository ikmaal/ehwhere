-- VS ranked matchmaking + FIDE-style ELO (run after lobby/game migrations)

-- ---------------------------------------------------------------------------
-- Schema
-- ---------------------------------------------------------------------------

create table if not exists public.player_elo (
  user_id uuid primary key references auth.users (id) on delete cascade,
  elo integer not null default 1000 check (elo >= 0),
  games_played integer not null default 0 check (games_played >= 0),
  wins integer not null default 0 check (wins >= 0),
  losses integer not null default 0 check (losses >= 0),
  draws integer not null default 0 check (draws >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.vs_queue (
  user_id uuid primary key references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  display_name text null,
  avatar_url text null,
  matched_lobby_code text null references public.lobbies (code) on delete set null
);

alter table public.vs_queue
  add column if not exists display_name text null,
  add column if not exists avatar_url text null;

alter table public.lobbies
  add column if not exists match_kind text not null default 'custom'
    check (match_kind in ('custom', 'vs'));

alter table public.lobbies
  add column if not exists vs_elo_applied_at timestamptz null;

alter table public.lobbies
  add column if not exists vs_elo_result jsonb null;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.player_elo enable row level security;
alter table public.vs_queue enable row level security;

drop policy if exists "Authenticated can read player_elo" on public.player_elo;
create policy "Authenticated can read player_elo"
  on public.player_elo
  for select
  to authenticated
  using (true);

drop policy if exists "Users read own vs_queue row" on public.vs_queue;
create policy "Users read own vs_queue row"
  on public.vs_queue
  for select
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Grants (reads only; writes via RPC)
-- ---------------------------------------------------------------------------

grant select on table public.player_elo to authenticated;
grant select on table public.vs_queue to authenticated;

revoke insert, update, delete on table public.player_elo from authenticated;
revoke insert, update, delete on table public.vs_queue from authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.generate_vs_lobby_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  attempt integer;
  suffix text;
  v_new_code text;
  i integer;
begin
  for attempt in 1..12 loop
    suffix := '';
    for i in 1..3 loop
      suffix := suffix || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    v_new_code := 'EHW' || suffix;
    if not exists (
      select 1 from public.lobbies l where l.code = v_new_code
    ) then
      return v_new_code;
    end if;
  end loop;
  raise exception 'Could not allocate lobby code';
end;
$$;

create or replace function public.ensure_player_elo(p_user_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.player_elo (user_id)
  values (p_user_id)
  on conflict (user_id) do nothing;
$$;

revoke all on function public.ensure_player_elo(uuid) from public;
grant execute on function public.ensure_player_elo(uuid) to authenticated;

create or replace function public.elo_expected(p_self integer, p_opp integer)
returns numeric
language sql
immutable
set search_path = public
as $$
  select 1.0 / (1.0 + power(10.0, (p_opp - p_self)::numeric / 400.0));
$$;

-- ---------------------------------------------------------------------------
-- Queue RPCs
-- ---------------------------------------------------------------------------

create or replace function public.vs_queue_lobby_is_resumable(p_code text)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.lobbies l
    where l.code = upper(trim(p_code))
      and l.match_kind = 'vs'
      and coalesce(l.game_phase, 'playing') <> 'finished'
      and (
        (
          l.status = 'waiting'
          and l.created_at >= now() - interval '20 minutes'
        )
        or (
          l.status = 'playing'
          and l.game_phase = 'playing'
        )
      )
  );
$$;

revoke all on function public.vs_queue_lobby_is_resumable(text) from public;
grant execute on function public.vs_queue_lobby_is_resumable(text) to authenticated;

create or replace function public.clear_stale_vs_queue_for_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user_id is null then
    return;
  end if;

  delete from public.vs_queue q
  where q.user_id = p_user_id
    and q.matched_lobby_code is not null
    and not public.vs_queue_lobby_is_resumable(q.matched_lobby_code);

  delete from public.vs_queue q
  where q.user_id = p_user_id
    and q.matched_lobby_code is null
    and q.joined_at < now() - interval '2 minutes';
end;
$$;

revoke all on function public.clear_stale_vs_queue_for_user(uuid) from public;
grant execute on function public.clear_stale_vs_queue_for_user(uuid) to authenticated;

create or replace function public.leave_vs_queue()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  select q.matched_lobby_code into v_code
  from public.vs_queue q
  where q.user_id = v_uid;

  delete from public.vs_queue q
  where q.user_id = v_uid;

  if v_code is not null then
    update public.vs_queue q
    set matched_lobby_code = null,
        joined_at = now()
    where q.matched_lobby_code = v_code
      and q.user_id <> v_uid
      and exists (
        select 1
        from public.lobbies l
        where l.code = v_code
          and l.match_kind = 'vs'
          and l.status = 'waiting'
          and coalesce(l.game_phase, 'playing') <> 'finished'
      );
  end if;
end;
$$;

revoke all on function public.leave_vs_queue() from public;
grant execute on function public.leave_vs_queue() to authenticated;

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

  perform public.clear_stale_vs_queue_for_user(v_uid);

  select * into v_row from public.vs_queue where user_id = v_uid;
  if not found then
    return jsonb_build_object('status', 'idle', 'your_elo', coalesce(v_elo, 1000));
  end if;

  if v_row.matched_lobby_code is null then
    return jsonb_build_object('status', 'waiting', 'your_elo', coalesce(v_elo, 1000));
  end if;

  if not public.vs_queue_lobby_is_resumable(v_row.matched_lobby_code) then
    perform public.clear_stale_vs_queue_for_user(v_uid);
    return jsonb_build_object('status', 'idle', 'your_elo', coalesce(v_elo, 1000));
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

revoke all on function public.get_vs_queue_status() from public;
grant execute on function public.get_vs_queue_status() to authenticated;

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

  -- Re-queueing closes your open VS run (ELO applies on finished)
  update public.lobbies l
  set game_phase = 'finished'
  from public.lobby_members m
  where m.lobby_code = l.code
    and m.user_id = v_uid
    and l.match_kind = 'vs'
    and l.status = 'playing'
    and l.game_phase is distinct from 'finished';

  -- Step out of friend lobbies when entering ranked queue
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

  -- Only block while actively in a VS round (both still in game UI)
  if exists (
    select 1
    from public.lobby_members m
    join public.lobbies l on l.code = m.lobby_code
    where m.user_id = v_uid
      and l.match_kind = 'vs'
      and l.status = 'playing'
      and l.game_phase = 'playing'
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

  perform public.clear_stale_vs_queue_for_user(v_uid);

  delete from public.vs_queue q
  where q.matched_lobby_code is null
    and q.joined_at < now() - interval '2 minutes'
    and q.user_id <> v_uid;

  perform public.ensure_player_elo(v_uid);
  select pe.elo into v_elo from public.player_elo pe where pe.user_id = v_uid;

  select * into v_existing from public.vs_queue where user_id = v_uid;
  if found then
    if v_existing.matched_lobby_code is not null
      and public.vs_queue_lobby_is_resumable(v_existing.matched_lobby_code) then
      return public.get_vs_queue_status();
    end if;

    delete from public.vs_queue where user_id = v_uid;
  end if;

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
    values (v_uid, trim(p_display_name), nullif(trim(p_avatar_url), ''))
    on conflict (user_id) do update
      set display_name = excluded.display_name,
          avatar_url = excluded.avatar_url,
          joined_at = now(),
          matched_lobby_code = null;
    return jsonb_build_object('status', 'waiting', 'your_elo', coalesce(v_elo, 1000));
  end if;

  v_code := public.generate_vs_lobby_code();
  v_host_id := v_opponent.user_id;
  v_guest_id := v_uid;

  insert into public.lobbies (
    code,
    host_id,
    game_mode,
    rounds,
    time_minutes,
    status,
    match_kind
  ) values (
    v_code,
    v_host_id,
    'Classic',
    5,
    1,
    'waiting',
    'vs'
  );

  insert into public.lobby_members (lobby_code, user_id, display_name, avatar_url, is_host, in_lobby, is_ready)
  values (
    v_code,
    v_host_id,
    coalesce(nullif(trim(v_opponent.display_name), ''), 'Player'),
    v_opponent.avatar_url,
    true,
    true,
    false
  );

  insert into public.lobby_members (lobby_code, user_id, display_name, avatar_url, is_host, in_lobby, is_ready)
  values (
    v_code,
    v_guest_id,
    trim(p_display_name),
    nullif(trim(p_avatar_url), ''),
    false,
    true,
    false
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

-- ---------------------------------------------------------------------------
-- Apply ELO after finished VS game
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

  if v_pts_a > v_pts_b then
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