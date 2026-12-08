-- Run once in Supabase Dashboard → SQL Editor if you see
-- "permission denied for table profiles" when saving profile / avatar.

grant usage on schema public to anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;

-- Ensure RLS policies exist (safe to re-run).
alter table public.profiles enable row level security;

drop policy if exists "Profiles are readable by authenticated users" on public.profiles;
create policy "Profiles are readable by authenticated users"
  on public.profiles
  for select
  to authenticated
  using (true);

drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);