-- Fix for "permission denied for table households".
-- Only needed if you ran an older copy of schema.sql (schema.sql now includes these lines).
-- Safe to run more than once, and it doesn't change any data.
grant usage on schema public to service_role;
grant select, insert, update, delete
  on households, roommates, availability, expenses, expense_shares, payments, chores
  to service_role;
