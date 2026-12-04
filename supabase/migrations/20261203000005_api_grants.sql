-- =============================================================================
-- EVWall API grants
-- New Supabase projects no longer expose new tables to the Data API
-- automatically, so we grant access explicitly here (reproducible, and
-- nothing is exposed by accident).
--
-- Two layers of protection:
--   1. GRANT  = may this role touch the table at all?
--   2. RLS    = which rows? (the policies in ..._003_rls_policies.sql)
-- Logged-in users get table-level access; RLS then narrows it per row.
-- Logged-out visitors (anon) get no table access at all.
-- =============================================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles, public.tracks, public.track_members,
  public.sponsors, public.sponsor_contacts,
  public.tasks, public.task_links, public.task_proof,
  public.meetings, public.courses, public.course_items
to authenticated;

-- Activity log is read-only for users; triggers write it.
grant select on public.task_events to authenticated;

revoke all on all tables in schema public from anon;
