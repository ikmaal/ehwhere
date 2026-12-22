-- Run in Supabase Dashboard → SQL Editor if feedback submit shows
-- "permission denied" / "Feedback table permissions are missing".

grant usage on schema public to authenticated;

grant insert, select on table public.app_feedback to authenticated;

alter table public.app_feedback enable row level security;

drop policy if exists "Users can submit feedback" on public.app_feedback;
create policy "Users can submit feedback"
  on public.app_feedback
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Admin can read feedback" on public.app_feedback;
create policy "Admin can read feedback"
  on public.app_feedback
  for select
  to authenticated
  using (public.is_feedback_admin());