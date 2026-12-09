-- Run once in Supabase SQL Editor so lobby rosters and game start sync instantly.
-- (The app also polls every few seconds if this is not run.)

alter publication supabase_realtime add table public.lobbies;
alter publication supabase_realtime add table public.lobby_members;