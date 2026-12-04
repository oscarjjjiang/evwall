-- =============================================================================
-- EVWall core schema: types and tables
-- Rules and permissions live in later migrations (functions/triggers, RLS,
-- storage) so each file has one job.
-- =============================================================================

-- ----- Enums: fixed lists of allowed values ---------------------------------
create type public.app_role         as enum ('admin', 'lead', 'member');
create type public.team_kind        as enum ('senior', 'junior');
create type public.task_stage       as enum ('not_started', 'in_progress', 'in_review', 'done');
create type public.proof_kind       as enum ('file', 'url');
create type public.task_event_kind  as enum ('created', 'stage_changed', 'blocked', 'unblocked',
                                             'reassigned', 'proof_added', 'proof_removed');
create type public.sponsor_support  as enum ('cash', 'in_kind', 'both');
create type public.sponsor_status   as enum ('prospect', 'contacted', 'committed', 'received', 'thanked');
create type public.course_item_kind as enum ('material', 'challenge');

-- ----- People ---------------------------------------------------------------
-- One row per login. Created automatically by a trigger on auth.users.
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  role        public.app_role  not null default 'member',
  team        public.team_kind not null default 'senior',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ----- Tracks: the four areas all work belongs to ---------------------------
create table public.tracks (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  slug        text not null unique,          -- stable code name used by policies (e.g. 'education')
  color       text not null,                 -- hex colour for board chips and the Gantt chart
  description text not null default '',
  position    int  not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Which tracks each person belongs to. A profile with role 'lead' leads
-- every track they are a member of.
create table public.track_members (
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  track_id    uuid not null references public.tracks (id)   on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (profile_id, track_id)
);
create index track_members_track_idx on public.track_members (track_id);

-- ----- Sponsors -------------------------------------------------------------
create table public.sponsors (
  id                   uuid primary key default gen_random_uuid(),
  name                 text not null,
  support_type         public.sponsor_support not null default 'cash',
  amount               numeric(10, 2) check (amount is null or amount >= 0),
  in_kind_description  text,
  status               public.sponsor_status not null default 'prospect',
  notes                text not null default '',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- Contact details live in their own table because RLS works per row, not per
-- column: this lets everyone see sponsors, but only leads/admins see contacts.
create table public.sponsor_contacts (
  id            uuid primary key default gen_random_uuid(),
  sponsor_id    uuid not null references public.sponsors (id) on delete cascade,
  contact_name  text not null,
  email         text,
  phone         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index sponsor_contacts_sponsor_idx on public.sponsor_contacts (sponsor_id);

-- ----- Tasks: every piece of club work --------------------------------------
create table public.tasks (
  id                  uuid primary key default gen_random_uuid(),
  title               text not null check (length(trim(title)) > 0),
  description         text not null default '',
  definition_of_done  text not null default '',   -- what "done" looks like, for new members
  track_id            uuid not null references public.tracks (id),
  owner_id            uuid not null references public.profiles (id),
  backup_id           uuid          references public.profiles (id),
  start_date          date,
  due_date            date,
  stage               public.task_stage not null default 'not_started',
  car_part            text,                       -- Build tasks only (enforced by trigger)
  sponsor_id          uuid references public.sponsors (id) on delete set null,
  is_blocked          boolean not null default false,
  blocked_reason      text,
  blocked_by          uuid references public.profiles (id) on delete set null,
  blocked_at          timestamptz,
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  constraint tasks_backup_differs_from_owner
    check (backup_id is null or backup_id <> owner_id),
  constraint tasks_due_after_start
    check (start_date is null or due_date is null or due_date >= start_date),
  constraint tasks_blocked_needs_reason
    check (not is_blocked or length(trim(coalesce(blocked_reason, ''))) > 0),
  constraint tasks_blocked_reason_one_line
    check (blocked_reason is null or (blocked_reason !~ '[\r\n]' and length(blocked_reason) <= 200))
);
create index tasks_track_idx   on public.tasks (track_id);
create index tasks_owner_idx   on public.tasks (owner_id);
create index tasks_backup_idx  on public.tasks (backup_id);
create index tasks_stage_idx   on public.tasks (stage);
create index tasks_due_idx     on public.tasks (due_date);
create index tasks_sponsor_idx on public.tasks (sponsor_id);
create index tasks_blocked_idx on public.tasks (is_blocked) where is_blocked;

-- Links between tasks (usually across tracks). Stored once per pair with
-- task_a < task_b; a trigger swaps them if you insert them the other way round.
create table public.task_links (
  id          uuid primary key default gen_random_uuid(),
  task_a      uuid not null references public.tasks (id) on delete cascade,
  task_b      uuid not null references public.tasks (id) on delete cascade,
  note        text not null default '',
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  constraint task_links_ordered_pair check (task_a < task_b),
  constraint task_links_unique_pair  unique (task_a, task_b)
);
create index task_links_b_idx on public.task_links (task_b);

-- Proof that work was done: an uploaded file (Storage path) or a URL.
create table public.task_proof (
  id            uuid primary key default gen_random_uuid(),
  task_id       uuid not null references public.tasks (id) on delete cascade,
  kind          public.proof_kind not null,
  storage_path  text,
  url           text,
  caption       text not null default '',
  uploaded_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  constraint task_proof_payload check (
    (kind = 'file' and storage_path is not null and url is null) or
    (kind = 'url'  and url is not null and storage_path is null)
  ),
  constraint task_proof_url_is_web check (url is null or url ~* '^https?://')
);
create index task_proof_task_idx on public.task_proof (task_id);

-- Activity history, written only by triggers. Powers task timelines now and
-- progress summaries (e.g. the future MCP server) later.
create table public.task_events (
  id          bigint generated always as identity primary key,
  task_id     uuid not null references public.tasks (id) on delete cascade,
  actor_id    uuid references public.profiles (id) on delete set null,
  kind        public.task_event_kind not null,
  from_stage  public.task_stage,
  to_stage    public.task_stage,
  note        text,
  created_at  timestamptz not null default now()
);
create index task_events_task_idx    on public.task_events (task_id, created_at);
create index task_events_created_idx on public.task_events (created_at);

-- ----- Hub content ----------------------------------------------------------
create table public.meetings (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default 'Club meeting',
  starts_at   timestamptz not null,
  location    text not null default '',
  agenda      text not null default '',
  created_by  uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index meetings_starts_idx on public.meetings (starts_at);

create table public.courses (
  id          uuid primary key default gen_random_uuid(),
  position    int  not null unique,       -- CAD=1, Simulation=2, ...
  title       text not null,
  summary     text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.course_items (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid not null references public.courses (id) on delete cascade,
  kind         public.course_item_kind not null,
  title        text not null,
  url          text,
  description  text not null default '',
  position     int  not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index course_items_course_idx on public.course_items (course_id, position);

-- ----- Reference data the app depends on (policies use the slugs) -----------
insert into public.tracks (name, slug, color, description, position) values
  ('Build',     'build',     '#2563eb', 'Design, fabricate and test the car.',                    1),
  ('Outreach',  'outreach',  '#ea580c', 'Find sponsors and keep them informed.',                  2),
  ('Media',     'media',     '#9333ea', 'Photos, video and posts that tell our story.',           3),
  ('Education', 'education', '#16a34a', 'Our junior branch: courses that train the next team.',   4);
