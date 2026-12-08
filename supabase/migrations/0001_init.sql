-- TripSplit schema + RLS for Supabase (Postgres).
-- Apply migrations 0001–0008 in order. The Supabase backend activates when
-- DATA_BACKEND=supabase and SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are set.
-- The default zero-config backend is in-memory.

-- Extensions
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Trips
-- ---------------------------------------------------------------------------
create table if not exists trips (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  origin text not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  currency text not null default 'INR',
  join_code text not null unique,
  status text not null default 'active' check (status in ('active', 'closed')),
  created_at timestamptz not null default now()
);

create table if not exists trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  name text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists trip_members_trip_idx on trip_members(trip_id);

create table if not exists stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  name text not null,
  "order" integer not null default 0,
  arrival_at timestamptz,
  departure_at timestamptz,
  stay_hours numeric,
  notes text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists stops_trip_idx on stops(trip_id);

create table if not exists legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  from_stop_id uuid not null references stops(id) on delete cascade,
  to_stop_id uuid not null references stops(id) on delete cascade,
  mode text not null default 'car'
    check (mode in ('car', 'bus', 'train', 'flight', 'bike', 'walking')),
  notes text not null default '',
  distance_km numeric,
  duration_minutes integer,
  created_at timestamptz not null default now()
);
create index if not exists legs_trip_idx on legs(trip_id);

create table if not exists expenses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  title text not null,
  amount_cents bigint not null check (amount_cents >= 0),
  category text not null
    check (category in ('stay', 'food', 'transport', 'activities', 'shopping', 'other')),
  date date not null,
  paid_by_member_id uuid not null references trip_members(id) on delete restrict,
  split_type text not null check (split_type in ('equal', 'exact')),
  exact_amounts jsonb not null default '{}'::jsonb,
  explicit_include_ids uuid[] not null default '{}',
  explicit_exclude_ids uuid[] not null default '{}',
  is_fixed_cost boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists expenses_trip_idx on expenses(trip_id);

create table if not exists expense_splits (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references expenses(id) on delete cascade,
  member_id uuid not null references trip_members(id) on delete cascade,
  amount_cents bigint not null check (amount_cents >= 0),
  unique (expense_id, member_id)
);
create index if not exists expense_splits_expense_idx on expense_splits(expense_id);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
-- RLS is enabled but permissive by default for the in-memory/demo phase; tighten
-- policies once a real auth model (Supabase Auth) is introduced.

alter table trips enable row level security;
alter table trip_members enable row level security;
alter table stops enable row level security;
alter table legs enable row level security;
alter table expenses enable row level security;
alter table expense_splits enable row level security;

-- Demo-friendly: allow authenticated users full access. Replace with
-- membership-based policies when Supabase Auth + user linking is added.
drop policy if exists "trips_all_authenticated" on trips;
create policy "trips_all_authenticated" on trips
  for all using (true) with check (true);

drop policy if exists "trip_members_all_authenticated" on trip_members;
create policy "trip_members_all_authenticated" on trip_members
  for all using (true) with check (true);

drop policy if exists "stops_all_authenticated" on stops;
create policy "stops_all_authenticated" on stops
  for all using (true) with check (true);

drop policy if exists "legs_all_authenticated" on legs;
create policy "legs_all_authenticated" on legs
  for all using (true) with check (true);

drop policy if exists "expenses_all_authenticated" on expenses;
create policy "expenses_all_authenticated" on expenses
  for all using (true) with check (true);

drop policy if exists "expense_splits_all_authenticated" on expense_splits;
create policy "expense_splits_all_authenticated" on expense_splits
  for all using (true) with check (true);

-- ---------------------------------------------------------------------------
-- Privileges (see 0002_grants.sql). Tables created via the SQL editor may not
-- inherit these; without them the service-role key gets "permission denied".
-- ---------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public
  to anon, authenticated, service_role;
grant usage, select on all sequences in schema public
  to anon, authenticated, service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables
  to anon, authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences
  to anon, authenticated, service_role;
