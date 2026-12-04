-- =============================================================================
-- EVWall Row Level Security
-- With RLS on, a table returns NOTHING unless a policy allows it. Policies
-- below are granted only `to authenticated`, so logged-out visitors (anon)
-- see nothing at all.
--
-- Summary:
--   read     : every logged-in user reads everything, except sponsor_contacts
--              (leads + admins only)
--   tasks    : leads create/edit/delete in their tracks; owner + backup update
--              (trigger limits them to stage/blocked); anyone may block via
--              the block_task() RPC
--   proof    : owner, backup, track lead, admin
--   sponsors : admins write
--   meetings : leads + admins write
--   courses  : Education leads + admins write
--   roles    : admins only (enforced by guard_profile_update trigger)
--
-- `(select auth.uid())` instead of `auth.uid()` lets Postgres compute it once
-- per query instead of once per row (Supabase performance recommendation).
-- =============================================================================

alter table public.profiles         enable row level security;
alter table public.tracks           enable row level security;
alter table public.track_members    enable row level security;
alter table public.sponsors         enable row level security;
alter table public.sponsor_contacts enable row level security;
alter table public.tasks            enable row level security;
alter table public.task_links       enable row level security;
alter table public.task_proof       enable row level security;
alter table public.task_events      enable row level security;
alter table public.meetings         enable row level security;
alter table public.courses          enable row level security;
alter table public.course_items     enable row level security;

-- ----- profiles -----------------------------------------------------------------
create policy "profiles: logged-in users read all"
  on public.profiles for select to authenticated using (true);

create policy "profiles: update self, or admin updates anyone"
  on public.profiles for update to authenticated
  using      (id = (select auth.uid()) or public.is_admin())
  with check (id = (select auth.uid()) or public.is_admin());

create policy "profiles: admin deletes"
  on public.profiles for delete to authenticated using (public.is_admin());

-- ----- tracks / track_members -----------------------------------------------------
create policy "tracks: logged-in users read all"
  on public.tracks for select to authenticated using (true);
create policy "tracks: admin writes"
  on public.tracks for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "track_members: logged-in users read all"
  on public.track_members for select to authenticated using (true);
create policy "track_members: admin writes"
  on public.track_members for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ----- tasks ----------------------------------------------------------------------
create policy "tasks: logged-in users read all"
  on public.tasks for select to authenticated using (true);

create policy "tasks: leads create in their tracks"
  on public.tasks for insert to authenticated
  with check (
    (public.is_admin() or public.is_lead_of(track_id))
    and created_by = (select auth.uid())
  );

create policy "tasks: owner, backup, track lead or admin update"
  on public.tasks for update to authenticated
  using (
    public.is_admin() or public.is_lead_of(track_id)
    or (select auth.uid()) in (owner_id, backup_id)
  )
  with check (
    public.is_admin() or public.is_lead_of(track_id)
    or (select auth.uid()) in (owner_id, backup_id)
  );

create policy "tasks: track lead or admin deletes"
  on public.tasks for delete to authenticated
  using (public.is_admin() or public.is_lead_of(track_id));

-- ----- task_links ----------------------------------------------------------------
create policy "task_links: logged-in users read all"
  on public.task_links for select to authenticated using (true);

create policy "task_links: people on either task create"
  on public.task_links for insert to authenticated
  with check (
    (public.can_edit_task(task_a) or public.can_edit_task(task_b))
    and created_by = (select auth.uid())
  );

create policy "task_links: people on either task delete"
  on public.task_links for delete to authenticated
  using (public.can_edit_task(task_a) or public.can_edit_task(task_b));

-- ----- task_proof (no UPDATE policy: proof is add/remove only) ---------------------
create policy "task_proof: logged-in users read all"
  on public.task_proof for select to authenticated using (true);

create policy "task_proof: task editors add"
  on public.task_proof for insert to authenticated
  with check (public.can_edit_task(task_id) and uploaded_by = (select auth.uid()));

create policy "task_proof: task editors remove"
  on public.task_proof for delete to authenticated
  using (public.can_edit_task(task_id));

-- ----- task_events (read-only; triggers write) -------------------------------------
create policy "task_events: logged-in users read all"
  on public.task_events for select to authenticated using (true);

-- ----- sponsors ------------------------------------------------------------------
create policy "sponsors: logged-in users read all"
  on public.sponsors for select to authenticated using (true);
create policy "sponsors: admin writes"
  on public.sponsors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "sponsor_contacts: leads and admins read"
  on public.sponsor_contacts for select to authenticated
  using (public.is_admin() or public.is_lead());
create policy "sponsor_contacts: admin writes"
  on public.sponsor_contacts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ----- meetings ------------------------------------------------------------------
create policy "meetings: logged-in users read all"
  on public.meetings for select to authenticated using (true);
create policy "meetings: leads and admins write"
  on public.meetings for all to authenticated
  using (public.is_admin() or public.is_lead())
  with check (public.is_admin() or public.is_lead());

-- ----- courses -------------------------------------------------------------------
create policy "courses: logged-in users read all"
  on public.courses for select to authenticated using (true);
create policy "courses: education leads and admins write"
  on public.courses for all to authenticated
  using (public.is_admin() or public.is_lead_of_slug('education'))
  with check (public.is_admin() or public.is_lead_of_slug('education'));

create policy "course_items: logged-in users read all"
  on public.course_items for select to authenticated using (true);
create policy "course_items: education leads and admins write"
  on public.course_items for all to authenticated
  using (public.is_admin() or public.is_lead_of_slug('education'))
  with check (public.is_admin() or public.is_lead_of_slug('education'));
