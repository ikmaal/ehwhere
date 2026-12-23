-- Run in Supabase SQL Editor if join_vs_queue fails with:
-- column reference "code" is ambiguous
-- (PL/pgSQL variable name collided with lobbies.code)

create or replace function public.generate_vs_lobby_code()
returns text
language plpgsql
volatile
set search_path = public
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  attempt integer;
  suffix text;
  v_new_code text;
  i integer;
begin
  for attempt in 1..12 loop
    suffix := '';
    for i in 1..3 loop
      suffix := suffix || substr(chars, 1 + floor(random() * length(chars))::int, 1);
    end loop;
    v_new_code := 'EHW' || suffix;
    if not exists (
      select 1 from public.lobbies l where l.code = v_new_code
    ) then
      return v_new_code;
    end if;
  end loop;
  raise exception 'Could not allocate lobby code';
end;
$$;