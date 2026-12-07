-- Extra fields for UPI settlement links and settlement tracking.
-- Safe to run on an existing database: additive columns with defaults only.

alter table trip_members add column if not exists upi_id text not null default '';

alter table trips add column if not exists settled_keys jsonb not null default '[]'::jsonb;
