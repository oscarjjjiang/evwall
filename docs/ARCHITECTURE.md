# Architecture

How EVWall is built and why. Useful if you want to change it, or write about it.

## Overview

```
Browser (React SPA)  ──supabase-js──▶  Supabase
                                       ├─ Postgres: tables, triggers, RLS policies  ← all rules live here
                                       ├─ Auth: email + password, invite-only
                                       ├─ Storage: private "task-proof" bucket
                                       └─ Edge Function: manage-members (needs the secret key)
```

There's no server of our own. The browser uses the **publishable** key, and
**Row Level Security (RLS)** in Postgres decides what each logged-in person can
read and write. The secret key exists only inside the Edge Function.

## Data model

| Table | Holds |
|---|---|
| `profiles` | One row per login (same id as `auth.users`): name, email, `role` (admin / lead / member), `team` (senior / junior), `is_active` |
| `tracks` | Areas of work: name, colour, order, `has_parts`, `is_education` |
| `track_members` | Who belongs to which track. A *lead* leads every track they belong to. |
| `tasks` | Title, description, `definition_of_done`, track, **one** `owner_id`, dates, `stage`, `car_part`, blocked flag + reason, `sponsor_id`, `proof_required` |
| `task_proof` | A file path in Storage *or* a URL, plus caption |
| `task_links` | Two linked tasks, stored once (`task_a < task_b`), with a note |
| `task_events` | Activity log written by triggers: stage changes, blocks, proof, reassignment |
| `sponsors`, `sponsor_contacts` | Sponsors are visible to all; contacts only to leads and admins |
| `meetings` | Date and time (`timestamptz`), location, agenda |
| `courses`, `course_items` | Modules in order; materials and challenges |
| `club_settings` | Single row: club name, tagline, week start |

## Where the rules are enforced

Everything important is enforced **in the database**, so the rules hold for the
app, the SQL editor, scripts, or a future MCP server alike.

| Rule | How |
|---|---|
| Who can read or write each table | RLS policies (`…003_rls_policies.sql` and later migrations), using helper functions `is_admin()`, `is_lead_of(track)`, `can_edit_task(task)` |
| Members may only change a task's **stage and blocked status** | RLS can limit *rows* but not *columns*, so trigger `tasks_10_guard_update` compares old and new rows as JSON and rejects any other changed column unless you lead the track. New columns are protected automatically. |
| Anyone can block any task | `block_task(task_id, reason)`: a `security definer` function that changes only the blocked fields, instead of giving everyone update rights |
| Done needs proof (when required) | Trigger `tasks_40_done_requires_proof`; trigger `task_proof_protect_last` stops deleting the last proof of a Done task |
| No self-promotion; always one admin | Trigger `guard_profile_update` |
| Parts only on parts tracks | Trigger `tasks_30_check_car_part` |
| Logged-out visitors see nothing | All privileges revoked from `anon`, except reading the club name for the login page |
| Proof files | Storage policies: the path is `<task_id>/<file>`; you can upload only into tasks you can edit. Files are read through short-lived signed URLs. |

The helper functions are `security definer` with `search_path = ''`. This avoids
the common Supabase bug where a policy queries a table whose own policy queries
back, which recurses forever.

## Key decisions

- **One owner per task.** Shared ownership blurs responsibility; a task with two
  people still has one person accountable.
- **Proof is optional per task.** The original design required proof for every
  Done task; the team changed it so leads tick *Proof required* only where a
  photo, file or link really matters. Anyone can still attach proof to any task.
- **Invite links, not invite emails.** Supabase's free email only reaches the
  project's own team, so admins copy a link into the team's chat instead. This
  needs no email setup.
- **Timeline: frappe-gantt.** MIT licence, no dependencies, about 20 KB gzipped,
  colour per bar, read-only mode. `gantt-task-react` was unmaintained and React
  18 only; SVAR Gantt was about 5× larger than a read-only view needs.
  frappe-gantt inserts text as HTML, so every task title is escaped first (`src/lib/escape.ts`).
- **Dark mode by remapping colours.** `src/dark-palette.css` (generated) swaps
  Tailwind's colour variables under `html[data-theme=dark]`, so pages need no
  `dark:` classes, and frappe-gantt's own dark theme keys off the same attribute.
- **Code splitting.** Pages load on first visit; React and Supabase are separate,
  long-cached files.

## Tests

- `tests/db-rules.test.ts` loads every migration and the seed into **PGlite**
  (Postgres in WebAssembly) with small stand-ins for Supabase's `auth` and
  `storage` schemas (`tests/supabase-stubs.sql`). Each test acts as a sample user
  inside a rolled-back transaction.
- `src/lib/*.test.ts`: dates, Weekly Review grouping and timeline mapping.
- `scripts/db-smoke-test.mjs` checks key rules against a real hosted project
  through the API.

## Ready for an MCP server

A future MCP server, which would let AI assistants create tasks and write
sponsor reports, can connect as a normal user and inherit every rule above.
`task_events` already records what happened and when, which is the raw material
for weekly and monthly summaries.
