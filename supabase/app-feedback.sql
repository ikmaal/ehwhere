-- App feedback submissions + private image storage. Run after schema.sql and storage.sql.

create or replace function public.is_feedback_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    lower(auth.jwt() ->> 'email') = lower('ikmal528@gmail.com'),
    false
  );
$$;

revoke all on function public.is_feedback_admin() from public;
grant execute on function public.is_feedback_admin() to authenticated;

create table if not exists public.app_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  is_anonymous boolean not null default false,
  message text not null,
  reporter_name text,
  reporter_email text,
  image_paths text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint app_feedback_message_len check (
    char_length(trim(message)) between 1 and 4000
  )
);

create index if not exists app_feedback_created_at_idx
  on public.app_feedback (created_at desc);

alter table public.app_feedback enable row level security;

grant usage on schema public to authenticated;

grant insert, select on table public.app_feedback to authenticated;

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

-- 5 MB per attachment (matches src/utils/feedbackApi.ts)
insert into storage.buckets (id, name, public, file_size_limit)
values ('feedback', 'feedback', false, 5242880)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit;

drop policy if exists "Users upload feedback images to own folder" on storage.objects;
create policy "Users upload feedback images to own folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'feedback'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Admin can read feedback images" on storage.objects;
create policy "Admin can read feedback images"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'feedback' and public.is_feedback_admin());