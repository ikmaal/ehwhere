-- Reset everyone's multiplayer games-played (and wins when history exists) to 0.
--
-- Run in Supabase Dashboard → SQL Editor (postgres / service role).
-- Does not change solo leaderboard stats.
--
-- If you have not run supabase/game-history.sql yet, only the guess cleanup
-- below applies (that is what profile stats use today).

begin;

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'public'
      and table_name = 'game_history'
  ) then
    truncate table public.game_history cascade;
    raise notice 'Truncated public.game_history';
  else
    raise notice 'Skipped: public.game_history does not exist (run game-history.sql when you want persisted match records)';
  end if;
end
$$;

-- Profile stats fall back to finished lobbies when history is empty or missing.
delete from public.lobby_round_guesses as g
using public.lobbies as l
where l.code = g.lobby_code
  and l.game_phase = 'finished';

commit;