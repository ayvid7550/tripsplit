-- 0002_grants.sql
-- Ensure table/sequence privileges for the roles the app and Supabase use.
--
-- Why: 0001 enables RLS and creates permissive policies, but tables created via
-- the Supabase SQL editor do NOT always inherit GRANTs for anon/authenticated/
-- service_role. Without these, even the service-role key gets
-- "permission denied for table ..." (error 42501). Run this once in the SQL
-- editor (or `supabase db push`). RLS still applies to anon/authenticated;
-- service_role also bypasses RLS.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public
  to anon, authenticated, service_role;

grant usage, select on all sequences in schema public
  to anon, authenticated, service_role;

-- Apply the same grants to future tables created by the current role.
alter default privileges in schema public
  grant select, insert, update, delete on tables
  to anon, authenticated, service_role;

alter default privileges in schema public
  grant usage, select on sequences
  to anon, authenticated, service_role;
