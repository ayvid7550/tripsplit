-- Optional member email for "email the settlement to me" notifications.
-- Safe to run on an existing database: additive column with a default only.

alter table trip_members add column if not exists email text not null default '';
