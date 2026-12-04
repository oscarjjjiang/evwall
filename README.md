# EVWall

Team-management web app for the Electrathon Club. All work is organised into
four **tracks** (Build, Outreach, Media, Education) and tracked as **tasks** on
one shared board.

**Stack:** React + Vite + TypeScript, React Router, Tailwind CSS, Supabase
(Postgres, Auth, Storage, Row Level Security).

## Setup (hosted Supabase)

1. **Create a project** at <https://supabase.com> (the free tier is fine).
2. **Environment:** copy `.env.example` to `.env` and fill in the Project URL
   and the anon/publishable key from *Project Settings → API*.
   Never put the `service_role`/secret key in `.env`: everything with a
   `VITE_` prefix ends up in the browser.
3. **Push the schema and sample data:**
   ```sh
   npx supabase login            # in a real terminal window; in PowerShell use npx.cmd
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push --remote --include-seed
   ```
   `--remote` targets the hosted project (without it the CLI looks for a local
   Docker database). Later schema changes: add a new migration file and run
   `npx supabase db push --remote` (without `--include-seed`).
4. **Make sign-up invite-only:** *Authentication → Sign In / Providers →*
   turn off **Allow new users to sign up**. Every logged-in user can read the
   board, so only invited people should be able to log in.
5. **Run it:**
   ```sh
   npm install
   npm run dev          # http://localhost:5173
   npm run test:smoke   # checks the database rules against your project
   ```

### Sample logins (seed data, password `evwall-dev-123`)

| Email | Name | Role | Tracks |
|---|---|---|---|
| admin@evwall.test | Sam Rivera | admin | – |
| lead.build@evwall.test | Jordan Lee | lead | Build |
| lead.outreach@evwall.test | Priya Shah | lead | Outreach, Media |
| member@evwall.test | Chris Park | member | Build, Media |
| junior@evwall.test | Mia Chen | member (junior) | Education, Build |

Delete these accounts before real members join.

## Project layout

```
supabase/migrations/   schema, rules, permissions: run in filename order
  …001_core_schema.sql         tables + enums + the 4 tracks
  …002_functions_triggers.sql  Done-needs-proof, member edit limits, activity log, block_task()
  …003_rls_policies.sql        who can read/write what
  …004_storage.sql             private "task-proof" bucket + its policies
supabase/seed.sql      sample users, tasks, sponsors, meetings, courses
scripts/               phase-1 smoke test (logs in as sample users via the API)
src/                   the React app
```

## How permissions work

| Who | Can |
|---|---|
| Logged out | nothing |
| Any member | read everything except sponsor contacts; mark any task **blocked** |
| Owner / backup of a task | move its stage, unblock it, add/remove proof |
| Lead | everything above + create/edit/delete tasks in tracks they belong to; see sponsor contacts; manage meetings (Education leads: courses) |
| Admin | everything, including sponsors, tracks, roles |

Rules enforced **in the database** (not just the UI), so they also hold for
the SQL editor or a future MCP server:

- A task can't move to **Done** without at least one proof, and you can't
  delete the last proof of a Done task.
- Owners/backups who aren't leads can change only stage and blocked status.
  Changes to any other column are rejected.
- Only admins can change roles or teams, and there is always at least one admin.
- `car_part` only on Build tasks; a blocked task needs a one-line reason.
