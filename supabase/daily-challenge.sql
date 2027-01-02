-- Daily Challenge: one scored run per user per Singapore calendar day.

create table if not exists public.daily_challenge_results (
  challenge_date date not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null,
  avatar_url text null,
  total_score integer not null check (total_score >= 0),
  completed_at timestamptz not null default now(),
  primary key (challenge_date, user_id)
);

create index if not exists daily_challenge_results_date_score_idx
  on public.daily_challenge_results (challenge_date, total_score desc);

alter table public.daily_challenge_results enable row level security;

grant select on table public.daily_challenge_results to anon, authenticated;

drop policy if exists "Anyone can read daily challenge results" on public.daily_challenge_results;
create policy "Anyone can read daily challenge results"
  on public.daily_challenge_results
  for select
  using (true);

create or replace function public.daily_challenge_today()
returns date
language sql
stable
set search_path = public
as $$
  select (timezone('Asia/Singapore', now()))::date;
$$;

revoke all on function public.daily_challenge_today() from public;
grant execute on function public.daily_challenge_today() to anon, authenticated;

create or replace function public.get_daily_challenge_status(p_challenge_date date default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_date date := coalesce(p_challenge_date, public.daily_challenge_today());
  v_score integer;
begin
  if v_uid is null then
    return jsonb_build_object(
      'challenge_date', v_date,
      'played', false,
      'your_score', null
    );
  end if;

  select r.total_score into v_score
  from public.daily_challenge_results r
  where r.challenge_date = v_date and r.user_id = v_uid;

  return jsonb_build_object(
    'challenge_date', v_date,
    'played', v_score is not null,
    'your_score', v_score
  );
end;
$$;

revoke all on function public.get_daily_challenge_status(date) from public;
grant execute on function public.get_daily_challenge_status(date) to anon, authenticated;

create or replace function public.get_daily_challenge_leaderboard(
  p_challenge_date date default null,
  p_limit integer default 20
)
returns table (
  user_id uuid,
  display_name text,
  avatar_url text,
  total_score integer,
  completed_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_date date := coalesce(p_challenge_date, public.daily_challenge_today());
  v_limit integer := greatest(1, least(coalesce(p_limit, 20), 50));
begin
  return query
  select
    r.user_id,
    r.display_name,
    r.avatar_url,
    r.total_score,
    r.completed_at
  from public.daily_challenge_results r
  where r.challenge_date = v_date
  order by r.total_score desc, r.completed_at asc
  limit v_limit;
end;
$$;

revoke all on function public.get_daily_challenge_leaderboard(date, integer) from public;
grant execute on function public.get_daily_challenge_leaderboard(date, integer) to anon, authenticated;

create or replace function public.submit_daily_challenge_score(
  p_challenge_date date,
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
  v_today date := public.daily_challenge_today();
  v_name text := coalesce(nullif(trim(p_display_name), ''), 'Player');
  v_avatar text := nullif(trim(p_avatar_url), '');
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  if p_challenge_date is null or p_challenge_date <> v_today then
    raise exception 'Daily challenge is only available for today';
  end if;

  if p_score is null or p_score < 0 then
    raise exception 'Invalid score';
  end if;

  if exists (
    select 1
    from public.daily_challenge_results r
    where r.challenge_date = p_challenge_date and r.user_id = v_uid
  ) then
    raise exception 'You already played today''s daily challenge';
  end if;

  insert into public.daily_challenge_results (
    challenge_date,
    user_id,
    display_name,
    avatar_url,
    total_score
  )
  values (p_challenge_date, v_uid, v_name, v_avatar, p_score);

  return p_score;
end;
$$;

revoke all on function public.submit_daily_challenge_score(date, text, integer, text) from public;
grant execute on function public.submit_daily_challenge_score(date, text, integer, text) to authenticated;