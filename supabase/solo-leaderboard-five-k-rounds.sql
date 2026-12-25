-- Cumulative count of solo rounds scored 5,000 (within 10 m). Run after solo-leaderboard-best-round.sql.

alter table public.solo_leaderboard
  add column if not exists five_k_rounds integer not null default 0
  check (five_k_rounds >= 0);

drop function if exists public.submit_solo_leaderboard_score(text, integer);
drop function if exists public.submit_solo_leaderboard_score(text, integer, text);

create or replace function public.submit_solo_leaderboard_score(
  p_display_name text,
  p_score integer,
  p_avatar_url text default null,
  p_round_best integer default null,
  p_five_k_in_game integer default 0
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_best integer;
  v_name text := coalesce(nullif(trim(p_display_name), ''), 'Player');
  v_avatar text := nullif(trim(p_avatar_url), '');
  v_round_best integer := 0;
  v_five_k integer := 0;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_score is null or p_score < 0 then
    raise exception 'invalid score';
  end if;
  if p_round_best is not null then
    if p_round_best < 0 or p_round_best > 5000 then
      raise exception 'invalid round score';
    end if;
    v_round_best := p_round_best;
  end if;
  if p_five_k_in_game is not null then
    if p_five_k_in_game < 0 then
      raise exception 'invalid five k count';
    end if;
    v_five_k := p_five_k_in_game;
  end if;

  insert into public.solo_leaderboard (
    user_id,
    display_name,
    avatar_url,
    best_score,
    games_played,
    best_round_score,
    five_k_rounds
  )
  values (v_uid, v_name, v_avatar, p_score, 1, v_round_best, v_five_k)
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    avatar_url = coalesce(excluded.avatar_url, solo_leaderboard.avatar_url),
    best_score = greatest(solo_leaderboard.best_score, excluded.best_score),
    games_played = solo_leaderboard.games_played + 1,
    best_round_score = greatest(solo_leaderboard.best_round_score, v_round_best),
    five_k_rounds = solo_leaderboard.five_k_rounds + v_five_k,
    updated_at = case
      when excluded.best_score > solo_leaderboard.best_score then now()
      else solo_leaderboard.updated_at
    end
  returning best_score into v_best;

  return v_best;
end;
$$;

revoke all on function public.submit_solo_leaderboard_score(text, integer, text, integer, integer) from public;
grant execute on function public.submit_solo_leaderboard_score(text, integer, text, integer, integer) to authenticated;