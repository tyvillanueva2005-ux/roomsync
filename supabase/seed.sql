-- Optional demo data for presenting RoomSync. Run after schema.sql.
-- Opens at /h/DEMO42. Running it again resets the demo household.
-- Dates are relative to today so the demo always has upcoming chores.

delete from households where join_code = 'DEMO42';

insert into households (id, name, join_code) values
  ('d0000000-0000-4000-8000-000000000001', 'Riverside Apt 4B', 'DEMO42');

insert into roommates (id, household_id, name) values
  ('d0000000-0000-4000-8000-0000000000a1', 'd0000000-0000-4000-8000-000000000001', 'Alex'),
  ('d0000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-000000000001', 'Sam'),
  ('d0000000-0000-4000-8000-0000000000a3', 'd0000000-0000-4000-8000-000000000001', 'Jordan');

-- Weekly free hours (0 = Sunday ... 6 = Saturday)
insert into availability (roommate_id, day_of_week, hours)
select r.id, d.day, case
  when r.name = 'Alex'   then case when d.day in (0, 6) then 3 else 1 end
  when r.name = 'Sam'    then case when d.day in (0, 6) then 1 else 2 end
  else                        case when d.day in (0, 6) then 4 else 0.5 end
end
from roommates r cross join generate_series(0, 6) as d(day)
where r.household_id = 'd0000000-0000-4000-8000-000000000001';

insert into expenses (id, household_id, name, amount_cents, category, expense_date, paid_by) values
  ('d0000000-0000-4000-8000-0000000000e1', 'd0000000-0000-4000-8000-000000000001', 'December rent', 240000, 'rent',      current_date - 9, 'd0000000-0000-4000-8000-0000000000a1'),
  ('d0000000-0000-4000-8000-0000000000e2', 'd0000000-0000-4000-8000-000000000001', 'Electric bill', 9645,   'utilities', current_date - 6, 'd0000000-0000-4000-8000-0000000000a2'),
  ('d0000000-0000-4000-8000-0000000000e3', 'd0000000-0000-4000-8000-000000000001', 'Groceries',     6320,   'groceries', current_date - 3, 'd0000000-0000-4000-8000-0000000000a3'),
  ('d0000000-0000-4000-8000-0000000000e4', 'd0000000-0000-4000-8000-000000000001', 'Paper towels and soap', 1899, 'supplies', current_date - 1, 'd0000000-0000-4000-8000-0000000000a2');

insert into expense_shares (expense_id, roommate_id, share_cents) values
  ('d0000000-0000-4000-8000-0000000000e1', 'd0000000-0000-4000-8000-0000000000a1', 80000),
  ('d0000000-0000-4000-8000-0000000000e1', 'd0000000-0000-4000-8000-0000000000a2', 80000),
  ('d0000000-0000-4000-8000-0000000000e1', 'd0000000-0000-4000-8000-0000000000a3', 80000),
  ('d0000000-0000-4000-8000-0000000000e2', 'd0000000-0000-4000-8000-0000000000a1', 3215),
  ('d0000000-0000-4000-8000-0000000000e2', 'd0000000-0000-4000-8000-0000000000a2', 3215),
  ('d0000000-0000-4000-8000-0000000000e2', 'd0000000-0000-4000-8000-0000000000a3', 3215),
  ('d0000000-0000-4000-8000-0000000000e3', 'd0000000-0000-4000-8000-0000000000a1', 3160),
  ('d0000000-0000-4000-8000-0000000000e3', 'd0000000-0000-4000-8000-0000000000a3', 3160),
  ('d0000000-0000-4000-8000-0000000000e4', 'd0000000-0000-4000-8000-0000000000a1', 633),
  ('d0000000-0000-4000-8000-0000000000e4', 'd0000000-0000-4000-8000-0000000000a2', 633),
  ('d0000000-0000-4000-8000-0000000000e4', 'd0000000-0000-4000-8000-0000000000a3', 633);

insert into payments (household_id, from_roommate, to_roommate, amount_cents, paid_on, note) values
  ('d0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-0000000000a2', 'd0000000-0000-4000-8000-0000000000a1', 80000, current_date - 8, 'Rent via Venmo'),
  ('d0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-0000000000a3', 'd0000000-0000-4000-8000-0000000000a1', 40000, current_date - 5, 'Half of rent, rest Friday');

-- Points = max(1, round(minutes / 10 x difficulty)), the same formula as lib/points.js
insert into chores (household_id, name, due_date, est_minutes, difficulty, assigned_to, status, completed_at, completed_by, points) values
  ('d0000000-0000-4000-8000-000000000001', 'Take out trash',      current_date - 7, 5,  1, 'd0000000-0000-4000-8000-0000000000a2', 'done', current_date - 7, 'd0000000-0000-4000-8000-0000000000a2', 1),
  ('d0000000-0000-4000-8000-000000000001', 'Deep clean kitchen',  current_date - 5, 60, 3, 'd0000000-0000-4000-8000-0000000000a1', 'done', current_date - 5, 'd0000000-0000-4000-8000-0000000000a1', 18),
  ('d0000000-0000-4000-8000-000000000001', 'Vacuum living room',  current_date - 4, 30, 2, 'd0000000-0000-4000-8000-0000000000a3', 'done', current_date - 4, 'd0000000-0000-4000-8000-0000000000a3', 6),
  ('d0000000-0000-4000-8000-000000000001', 'Scrub bathroom',      current_date - 2, 45, 3, 'd0000000-0000-4000-8000-0000000000a2', 'done', current_date - 2, 'd0000000-0000-4000-8000-0000000000a2', 14),
  ('d0000000-0000-4000-8000-000000000001', 'Wash dishes',         current_date + 1, 20, 1, 'd0000000-0000-4000-8000-0000000000a3', 'open', null, null, 2),
  ('d0000000-0000-4000-8000-000000000001', 'Mop floors',          current_date + 3, 40, 2, 'd0000000-0000-4000-8000-0000000000a1', 'open', null, null, 8),
  ('d0000000-0000-4000-8000-000000000001', 'Restock toilet paper', current_date + 2, 45, 1, null, 'open', null, null, 5);
