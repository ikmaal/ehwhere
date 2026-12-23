-- Enable realtime on vs_queue so waiting players see matched_lobby_code updates immediately.
-- Run once in Supabase SQL Editor (after vs-matchmaking.sql).

alter table public.vs_queue replica identity full;

alter publication supabase_realtime add table public.vs_queue;