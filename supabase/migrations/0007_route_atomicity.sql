-- 0007_route_atomicity.sql
-- Make route mutations safe under concurrent edits.
--
-- * one leg per consecutive pair
-- * one order per stop per trip
-- * add/delete/reorder run inside a single transaction with a per-trip lock
--
-- Apply this after 0006_security.sql. The application falls back to the old
-- read-then-write path if these RPCs are not present, so deploy order does not
-- break reads, but the atomic path (and the constraints) only activate once
-- this migration is applied.

begin;

-- Remove duplicate legs before adding the uniqueness guarantee. Keep the
-- earliest physical row for each (trip, from, to) pair.
delete from public.legs a
using public.legs b
where a.trip_id = b.trip_id
  and a.from_stop_id = b.from_stop_id
  and a.to_stop_id = b.to_stop_id
  and a.ctid > b.ctid;

alter table public.legs
  drop constraint if exists legs_trip_pair_key;
alter table public.legs
  add constraint legs_trip_pair_key unique (trip_id, from_stop_id, to_stop_id);

-- Renumber any duplicate/gapped stop orders before adding uniqueness.
with ranked as (
  select id,
         row_number() over (
           partition by trip_id
           order by "order", created_at, id
         ) - 1 as rn
  from public.stops
)
update public.stops s
set "order" = r.rn
from ranked r
where s.id = r.id
  and s."order" <> r.rn;

alter table public.stops
  drop constraint if exists stops_trip_order_key;
alter table public.stops
  add constraint stops_trip_order_key unique (trip_id, "order");

-- Keep legs in sync with the current consecutive stop pairs. Surviving legs keep
-- their mode/notes; missing pairs get the default car mode.
create or replace function public.reconcile_legs(p_trip uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.legs l
  where l.trip_id = p_trip
    and not exists (
      select 1
      from public.stops a
      join public.stops b
        on b.trip_id = a.trip_id
       and b."order" = a."order" + 1
      where a.trip_id = p_trip
        and a.id = l.from_stop_id
        and b.id = l.to_stop_id
    );

  insert into public.legs (trip_id, from_stop_id, to_stop_id, mode)
  select p_trip, a.id, b.id, 'car'
  from public.stops a
  join public.stops b
    on b.trip_id = a.trip_id
   and b."order" = a."order" + 1
  where a.trip_id = p_trip
  on conflict (trip_id, from_stop_id, to_stop_id) do nothing;
end;
$$;

create or replace function public.add_stop_atomic(
  p_trip uuid,
  p_name text,
  p_position integer,
  p_arrival timestamptz,
  p_departure timestamptz,
  p_stay numeric,
  p_notes text
)
returns setof public.stops
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_pos integer;
  v_stop public.stops;
begin
  perform pg_advisory_xact_lock(hashtext(p_trip::text));
  select count(*) into v_count from public.stops where trip_id = p_trip;
  v_pos := greatest(0, least(coalesce(p_position, v_count), v_count));

  -- Two-phase renumber avoids transient unique violations.
  update public.stops set "order" = "order" + 1000000 where trip_id = p_trip;
  update public.stops
  set "order" = ("order" - 1000000)
    + case when ("order" - 1000000) >= v_pos then 1 else 0 end
  where trip_id = p_trip;

  insert into public.stops (
    trip_id, name, "order", arrival_at, departure_at, stay_hours, notes
  )
  values (p_trip, p_name, v_pos, p_arrival, p_departure, p_stay, coalesce(p_notes, ''))
  returning * into v_stop;

  perform public.reconcile_legs(p_trip);
  return next v_stop;
end;
$$;

create or replace function public.delete_stop_atomic(p_trip uuid, p_stop uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_trip::text));
  delete from public.stops where id = p_stop and trip_id = p_trip;
  get diagnostics v_deleted = row_count;
  if v_deleted = 0 then
    raise exception 'Stop not found';
  end if;

  update public.stops set "order" = "order" + 1000000 where trip_id = p_trip;
  with ranked as (
    select id,
           (row_number() over (order by ("order" - 1000000)) - 1)::integer as rn
    from public.stops
    where trip_id = p_trip
  )
  update public.stops s
  set "order" = r.rn
  from ranked r
  where s.id = r.id;

  perform public.reconcile_legs(p_trip);
end;
$$;

create or replace function public.reorder_stops_atomic(p_trip uuid, p_ordered uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(p_trip::text));
  select count(*) into v_count from public.stops where trip_id = p_trip;

  if coalesce(array_length(p_ordered, 1), 0) <> v_count then
    raise exception 'Reorder must include every stop exactly once';
  end if;
  if (
    select count(distinct x.id)
    from unnest(p_ordered) as x(id)
  ) <> v_count then
    raise exception 'Reorder must include every stop exactly once';
  end if;
  if exists (
    select 1
    from unnest(p_ordered) as x(id)
    where not exists (
      select 1 from public.stops s where s.trip_id = p_trip and s.id = x.id
    )
  ) then
    raise exception 'Reorder contains a stop from another trip';
  end if;

  update public.stops set "order" = "order" + 1000000 where trip_id = p_trip;
  with ordered as (
    select id, (ord - 1)::integer as rn
    from unnest(p_ordered) with ordinality as t(id, ord)
  )
  update public.stops s
  set "order" = o.rn
  from ordered o
  where s.id = o.id
    and s.trip_id = p_trip;

  perform public.reconcile_legs(p_trip);
end;
$$;

-- Only the server-side service role may call these functions.
revoke all on function public.reconcile_legs(uuid) from public, anon, authenticated;
revoke all on function public.add_stop_atomic(uuid, text, integer, timestamptz, timestamptz, numeric, text) from public, anon, authenticated;
revoke all on function public.delete_stop_atomic(uuid, uuid) from public, anon, authenticated;
revoke all on function public.reorder_stops_atomic(uuid, uuid[]) from public, anon, authenticated;

grant execute on function public.reconcile_legs(uuid) to service_role;
grant execute on function public.add_stop_atomic(uuid, text, integer, timestamptz, timestamptz, numeric, text) to service_role;
grant execute on function public.delete_stop_atomic(uuid, uuid) to service_role;
grant execute on function public.reorder_stops_atomic(uuid, uuid[]) to service_role;

commit;
