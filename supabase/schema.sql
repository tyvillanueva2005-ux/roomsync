-- RoomSync database schema
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- It is safe to run again: it drops and recreates the RoomSync tables (deleting their data).

drop table if exists chores, payments, expense_shares, expenses, availability, roommates, households cascade;

-- A household is opened with its join code (no user accounts).
create table households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  join_code text not null unique check (join_code ~ '^[A-Z2-9]{6}$'),
  created_at timestamptz not null default now()
);

create table roommates (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
create index on roommates (household_id);

-- Hours each roommate is free on each day of the week (0 = Sunday ... 6 = Saturday).
create table availability (
  roommate_id uuid not null references roommates(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  hours numeric(4,1) not null default 0 check (hours between 0 and 24),
  primary key (roommate_id, day_of_week)
);

-- Money is stored as whole cents to avoid rounding errors.
create table expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  amount_cents integer not null check (amount_cents > 0),
  category text not null default 'other'
    check (category in ('rent', 'utilities', 'groceries', 'supplies', 'other')),
  expense_date date not null default current_date,
  paid_by uuid not null references roommates(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on expenses (household_id);

-- How much of an expense each roommate is responsible for.
create table expense_shares (
  expense_id uuid not null references expenses(id) on delete cascade,
  roommate_id uuid not null references roommates(id) on delete cascade,
  share_cents integer not null check (share_cents >= 0),
  primary key (expense_id, roommate_id)
);

-- A record that one roommate paid another back. No real money moves through RoomSync.
create table payments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  from_roommate uuid not null references roommates(id) on delete cascade,
  to_roommate uuid not null references roommates(id) on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  paid_on date not null default current_date,
  note text check (char_length(note) <= 120),
  created_at timestamptz not null default now(),
  check (from_roommate <> to_roommate)
);
create index on payments (household_id);

create table chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references households(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  due_date date not null,
  est_minutes integer not null check (est_minutes between 1 and 600),
  difficulty smallint not null check (difficulty between 1 and 3), -- 1 easy, 2 medium, 3 hard
  assigned_to uuid references roommates(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'done')),
  completed_at date,
  completed_by uuid references roommates(id) on delete set null,
  points integer not null default 0,
  created_at timestamptz not null default now()
);
create index on chores (household_id);

-- Security: Row Level Security is ON with no policies, so the public "anon" key
-- cannot read or change anything. Only the RoomSync server (using the secret key,
-- which bypasses RLS) can, and it always filters by the household's join code.
alter table households enable row level security;
alter table roommates enable row level security;
alter table availability enable row level security;
alter table expenses enable row level security;
alter table expense_shares enable row level security;
alter table payments enable row level security;
alter table chores enable row level security;

-- Let the server's role (service_role, used by the secret key) read and write the tables.
-- Newer Supabase projects don't grant this automatically. Nothing is granted to anon or
-- authenticated, so the public key still can't touch household data.
grant usage on schema public to service_role;
grant select, insert, update, delete
  on households, roommates, availability, expenses, expense_shares, payments, chores
  to service_role;
