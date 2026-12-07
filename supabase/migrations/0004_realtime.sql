-- 0004_realtime.sql
-- Publish the trip tables on Supabase Realtime so connected clients can receive
-- postgres_changes events. The app also works without this (pages still refresh
-- on navigation); Realtime is an enhancement.
--
-- Idempotent: safe to re-run. `alter publication ... add table` raises
-- duplicate_object (42710) when a table is already published, which we ignore.
-- NOTE: Realtime must also be enabled for the project/table in the Supabase
-- dashboard (Database -> Replication, or the Realtime settings page).

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.trips;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.trip_members;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.stops;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.legs;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.expenses;
exception
  when duplicate_object then null;
end $$;
