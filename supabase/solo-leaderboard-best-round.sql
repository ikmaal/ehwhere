-- Tracks best single-round solo score (for 5K Club achievement). Run after solo-leaderboard-games-played.sql.
-- Existing rows get best_round_score = 0; the badge should stay locked until a 5000-point round is saved via the app.
-- If a row was set incorrectly, reset with: update public.solo_leaderboard set best_round_score = 0;

alter table public.solo_leaderboard
  add column if not exists best_round_score integer not null default 0
  check (best_round_score >= 0 and best_round_score <= 5000);

drop function if exists public.submit_solo_leaderboard_score(text, integer);
drop function if exists public.submit_solo_leaderboard_score(text, integer, text);

create or replace function public.submit_solo_leaderboard_score(
  p_display_name text,
  p_score integer,
  p_avatar_url text default null,
  p_round_best integer default null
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

  insert into public.solo_leaderboard (user_id, display_name, avatar_url, best_score, games_played, best_round_score)
  values (v_uid, v_name, v_avatar, p_score, 1, v_round_best)
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    avatar_url = coalesce(excluded.avatar_url, solo_leaderboard.avatar_url),
    best_score = greatest(solo_leaderboard.best_score, excluded.best_score),
    games_played = solo_leaderboard.games_played + 1,
    best_round_score = greatest(solo_leaderboard.best_round_score, v_round_best),
    updated_at = case
      when excluded.best_score > solo_leaderboard.best_score then now()
      else solo_leaderboard.updated_at
    end
  returning best_score into v_best;

  return v_best;
end;
$$;

revoke all on function public.submit_solo_leaderboard_score(text, integer, text, integer) from public;
grant execute on function public.submit_solo_leaderboard_score(text, integer, text, integer) to authenticated;