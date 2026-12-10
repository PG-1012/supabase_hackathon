-- =====================================================================
-- Hot Takes: explicit table privileges
-- Newer Supabase projects don't auto-grant new tables to API roles, which
-- shows up as "permission denied for table rooms". RLS still decides which
-- rows each user can see or change; these grants only open the tables.
-- Run once in Supabase → SQL Editor.
-- =====================================================================

grant usage on schema public to authenticated;

grant select on public.rooms, public.players, public.takes, public.votes, public.room_screens to authenticated;
grant update on public.rooms to authenticated;
grant insert on public.takes, public.votes to authenticated;
grant usage, select on sequence public.takes_id_seq to authenticated;

grant select on public.take_results, public.leaderboard to authenticated;
