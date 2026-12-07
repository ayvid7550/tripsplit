-- seed_demo.sql — idempotent demo trip (join code RAJ123).
-- Run in the Supabase SQL editor after 0001 + 0002 so /demo has data on the
-- deployed (Supabase) site. Safe to re-run: every insert is ON CONFLICT DO NOTHING.
-- Mirrors the in-memory seed (Rajasthan Trip: Delhi -> Jaipur -> Pushkar -> Udaipur,
-- with Neha joining on Day 4 so the late-joiner rule is demonstrable).

insert into trips (id, name, origin, destination, start_date, end_date, currency, join_code, status)
values ('00000000-0000-0000-0000-000000000001', 'Rajasthan Trip', 'Delhi', 'Udaipur',
        '2026-12-01', '2026-12-06', 'INR', 'RAJ123', 'active')
on conflict do nothing;

insert into trip_members (id, trip_id, name, role, joined_at) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000001', 'Aman',  'admin',  '2026-12-01T08:00:00Z'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000001', 'Riya',  'member', '2026-12-01T08:00:00Z'),
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000001', 'Karan', 'member', '2026-12-01T08:00:00Z'),
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-000000000001', 'Neha',  'member', '2026-12-04T10:00:00Z')
on conflict do nothing;

insert into stops (id, trip_id, name, "order", arrival_at, departure_at, stay_hours, notes) values
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000001', 'Delhi',   0, '2026-12-01T08:00:00Z', '2026-12-01T10:00:00Z', null, 'Start of the trip'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000001', 'Jaipur',  1, '2026-12-01T16:00:00Z', '2026-12-03T09:00:00Z', 41,   'Pink City'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-000000000001', 'Pushkar', 2, '2026-12-03T13:00:00Z', '2026-12-05T08:00:00Z', 43,   'Brahma temple & lake'),
  ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-000000000001', 'Udaipur', 3, '2026-12-05T16:00:00Z', '2026-12-06T18:00:00Z', 26,   'City of Lakes')
on conflict do nothing;

insert into legs (id, trip_id, from_stop_id, to_stop_id, mode, notes) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2', 'train', 'Delhi → Jaipur by train'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b3', 'car',   'Jaipur → Pushkar by cab'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b4', 'bus',   'Pushkar → Udaipur by bus')
on conflict do nothing;

insert into expenses (id, trip_id, title, amount_cents, category, date, paid_by_member_id, split_type, is_fixed_cost) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-000000000001', 'Jaipur hotel booking',        900000, 'stay',      '2026-12-01', '00000000-0000-0000-0000-0000000000a1', 'equal', true),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-000000000001', 'Cab to railway station',       60000, 'transport', '2026-12-01', '00000000-0000-0000-0000-0000000000a3', 'equal', false),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-000000000001', 'Dinner in Jaipur',            240000, 'food',      '2026-12-02', '00000000-0000-0000-0000-0000000000a2', 'equal', false),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-000000000001', 'Scooter rental in Pushkar',   120000, 'transport', '2026-12-04', '00000000-0000-0000-0000-0000000000a3', 'equal', false),
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-000000000001', 'Udaipur city tour',           150000, 'activities','2026-12-05', '00000000-0000-0000-0000-0000000000a2', 'equal', false)
on conflict do nothing;
