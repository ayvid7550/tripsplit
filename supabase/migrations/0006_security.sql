-- 0006_security.sql
-- Lock down the public API: revoke public writes. Every write goes through
-- Next.js Server Actions using the server-only service-role key.
--
-- NOTE: 0008_lock_down_reads.sql supersedes the SELECT grant below. The app no
-- longer uses browser-side Realtime, so anonymous reads are removed entirely.
--
-- IMPORTANT: apply this migration in the Supabase SQL editor (or `supabase db
-- push`) before evaluating the live site. The application code alone cannot
-- change database grants/policies.

begin;

-- 1) No public writes.
revoke insert, update, delete on all tables in schema public
  from anon, authenticated;
revoke usage, select on all sequences in schema public
  from anon, authenticated;
revoke execute on all functions in schema public
  from anon, authenticated;

-- Stop future tables/sequences from inheriting write grants for public roles.
alter default privileges in schema public
  revoke insert, update, delete on tables from anon, authenticated;
alter default privileges in schema public
  revoke usage, select on sequences from anon, authenticated;

-- 2) Keep read-only access for Realtime and public trip pages.
grant usage on schema public to anon, authenticated;
grant select on all tables in schema public to anon, authenticated;

-- 3) Replace the permissive `for all` policies with SELECT-only policies.
drop policy if exists "trips_all_authenticated" on trips;
drop policy if exists "trip_members_all_authenticated" on trip_members;
drop policy if exists "stops_all_authenticated" on stops;
drop policy if exists "legs_all_authenticated" on legs;
drop policy if exists "expenses_all_authenticated" on expenses;
drop policy if exists "expense_splits_all_authenticated" on expense_splits;

-- Drop the new policies too so this migration can be re-run safely if a previous
-- attempt stopped part-way through.
drop policy if exists "trips_select_public" on trips;
drop policy if exists "trip_members_select_public" on trip_members;
drop policy if exists "stops_select_public" on stops;
drop policy if exists "legs_select_public" on legs;
drop policy if exists "expenses_select_public" on expenses;
drop policy if exists "expense_splits_select_public" on expense_splits;

create policy "trips_select_public" on trips
  for select to anon, authenticated using (true);
create policy "trip_members_select_public" on trip_members
  for select to anon, authenticated using (true);
create policy "stops_select_public" on stops
  for select to anon, authenticated using (true);
create policy "legs_select_public" on legs
  for select to anon, authenticated using (true);
create policy "expenses_select_public" on expenses
  for select to anon, authenticated using (true);
create policy "expense_splits_select_public" on expense_splits
  for select to anon, authenticated using (true);

commit;
