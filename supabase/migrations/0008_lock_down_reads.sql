-- 0008_lock_down_reads.sql
-- Close the remaining public read surface.
--
-- 0006 revoked public writes but kept SELECT for anonymous clients so Supabase
-- Realtime could deliver postgres_changes. That also exposed every join code,
-- member email and UPI ID to anyone holding the public anon key. The app no
-- longer uses browser-side Realtime: every read/write goes through Next.js
-- Server Components / Server Actions with the server-only service-role key, and
-- pages refresh on navigation or after each action.
--
-- This migration therefore removes anonymous/authenticated access completely.
-- Apply it after 0006. The anon key becomes unusable against PostgREST, which is
-- intentional: there is no public database API to authorise.

begin;

-- Drop the SELECT-only policies that 0006 created.
drop policy if exists "trips_select_public" on public.trips;
drop policy if exists "trip_members_select_public" on public.trip_members;
drop policy if exists "stops_select_public" on public.stops;
drop policy if exists "legs_select_public" on public.legs;
drop policy if exists "expenses_select_public" on public.expenses;
drop policy if exists "expense_splits_select_public" on public.expense_splits;

-- Revoke reads (0006 granted these explicitly).
revoke select on all tables in schema public from anon, authenticated;
revoke select on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from anon, authenticated;

-- Do not let future tables/functions inherit public reads either.
alter default privileges in schema public
  revoke select on tables from anon, authenticated;
alter default privileges in schema public
  revoke select on sequences from anon, authenticated;
alter default privileges in schema public
  revoke execute on functions from anon, authenticated;

-- Removing USAGE makes the intent explicit: anonymous clients have no schema
-- access at all. The service role is unaffected and continues to serve the app.
revoke usage on schema public from anon, authenticated;

commit;
