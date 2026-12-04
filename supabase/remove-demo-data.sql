-- =============================================================================
-- Remove EVWall's demo data (the 5 sample logins and everything they made).
--
-- Run this in Supabase: Dashboard -> SQL Editor -> paste -> Run.
-- BEFORE running: log in with your own account and make yourself an admin
-- (see docs/SETUP.md, "Make yourself the first admin"). The script refuses to
-- run if that would leave the club with no admin.
--
-- Kept on purpose: the 4 starter courses (CAD, Simulation, Electronics, Design
-- report). Edit or delete them on the Hub page. Your tracks and club settings
-- are not touched.
-- =============================================================================
do $$
declare
  demo_users uuid[] := array[
    'a0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002',
    'a0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004',
    'a0000000-0000-4000-8000-000000000005'
  ]::uuid[];
begin
  if not exists (
    select 1 from public.profiles
    where role = 'admin' and is_active and id <> all (demo_users)
  ) then
    raise exception 'Make your own account an admin first, otherwise nobody could manage the club after this.';
  end if;

  -- Demo tasks (their proof, links and history go with them).
  delete from public.tasks
  where id::text like 'b0000000-0000-4000-8000-%' or owner_id = any (demo_users);
  -- Demo sponsors (and their contacts).
  delete from public.sponsors where id::text like 'c0000000-0000-4000-8000-%';
  -- Meetings the demo users created.
  delete from public.meetings where created_by = any (demo_users);
  -- The demo logins themselves (profiles and track memberships follow).
  delete from auth.identities where user_id = any (demo_users);
  delete from auth.users where id = any (demo_users);

  raise notice 'Demo data removed.';
end $$;
