-- Solo play best scores (signed-in players only; submit via RPC).

create table if not exists public.solo_leaderboard (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text null,
  best_score integer not null default 0 check (best_score >= 0),
  updated_at timestamptz not null default now()
);

create index if not exists solo_leaderboard_best_score_idx
  on public.solo_leaderboard (best_score desc);

alter table public.solo_leaderboard enable row level security;

grant select on table public.solo_leaderboard to anon, authenticated;

drop policy if exists "Anyone can read solo leaderboard" on public.solo_leaderboard;
create policy "Anyone can read solo leaderboard"
  on public.solo_leaderboard
  for select
  using (true);

drop function if exists public.submit_solo_leaderboard_score(text, integer);

create or replace function public.submit_solo_leaderboard_score(
  p_display_name text,
  p_score integer,
  p_avatar_url text default null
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
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;
  if p_score is null or p_score < 0 then
    raise exception 'invalid score';
  end if;

  insert into public.solo_leaderboard (user_id, display_name, avatar_url, best_score)
  values (v_uid, v_name, v_avatar, p_score)
  on conflict (user_id) do update
  set
    display_name = excluded.display_name,
    avatar_url = coalesce(excluded.avatar_url, solo_leaderboard.avatar_url),
    best_score = greatest(solo_leaderboard.best_score, excluded.best_score),
    updated_at = case
      when excluded.best_score > solo_leaderboard.best_score then now()
      else solo_leaderboard.updated_at
    end
  returning best_score into v_best;

  return v_best;
end;
$$;

revoke all on function public.submit_solo_leaderboard_score(text, integer, text) from public;
grant execute on function public.submit_solo_leaderboard_score(text, integer, text) to authenticated;