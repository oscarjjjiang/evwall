# Customizing EVWall for your team

Every Electrathon team is organized a little differently. Most things can be
changed **inside the app** by an admin, with no code. The rest are small code
changes, listed below with the exact file to edit.

## In the app (no code)

| What | Where | Notes |
|---|---|---|
| Team name and tagline | **Club settings** | Shown in the header and on the login page. |
| Tracks | **Club settings → Tracks** | Rename, recolour, reorder, add or delete. Example sets below. |
| Which tracks have car parts | Track switch *Tasks can name a part / subsystem* | Shows the **Part** field on that track's tasks (Drivetrain, Brakes, Electrical…). |
| Which track runs training | Track switch *Leads of this track manage courses* | Leads of that track can edit the Hub's courses. |
| Week start (Mon / Sun / …) | **Club settings** | Used by the Weekly Review's "due this week". |
| Course modules, materials, challenges | **Hub → Courses** | The 4 starter modules can be edited or deleted. |
| Who's a lead, member or admin; senior or junior | **Members** | A lead leads every track they belong to. |
| Sponsors and statuses | **Sponsors** | |
| Which tasks require proof | Task form tick box | Per task. |
| Colour mode | Header switcher | Per person, per device. |

### Example track setups

| Team style | Tracks |
|---|---|
| Default | Build · Outreach · Media · Education |
| Engineering-heavy | Mechanical (parts) · Electrical (parts) · Body & Aero (parts) · Business · Media |
| Small team | Car (parts) · Sponsors & Media · Race prep |
| Race-season focus | Build (parts) · Testing · Race Day Ops · Outreach · Training (courses) |

Changing tracks never loses tasks: renaming keeps every task in place. Only
deleting a track requires moving its tasks first.

## Small code changes

You'll need the code on your computer (see the [setup guide](SETUP.md), steps 2
and 3). After editing, check with `npm run dev`, then push to your fork. Your
host redeploys automatically.

| What | File | How |
|---|---|---|
| Logo / icon (the ⚡) | `src/components/Layout.tsx`, `src/pages/Login.tsx` | Replace the `⚡` with an emoji or an `<img src="/logo.png">` (put the image in `public/`). |
| Browser tab title | `index.html` | Change `<title>EVWall</title>`. |
| Stage names and hints | `src/lib/types.ts` (`STAGES`) | Change the **labels** and hints only, e.g. "In review" → "Checked by lead". The four stages themselves are fixed in the database. |
| Starter courses | `supabase/seed.sql` (courses section) | Only affects new projects loaded with demo data. For your live team, edit courses on the Hub. |
| Dark-mode colours | `scripts/gen-dark-palette.mjs` | Adjust, then run `node scripts/gen-dark-palette.mjs`. |
| Light-mode colours | Tailwind classes in `src/components/ui.tsx` | The app uses Tailwind's `slate` palette for neutrals. |

## Database changes (for developers)

Changes to tables or rules go in a **new** file in `supabase/migrations/`.
**Never edit a migration that has already been pushed.** Name it with a later
timestamp, e.g. `20270115000001_add_build_hours.sql`, then:

```sh
npx supabase db push --remote                                      # apply it to your project
npx supabase gen types typescript --remote > src/lib/database.types.ts
npm test                                                           # the rule tests run your migrations too
```

Some things are **fixed in the database** on purpose. Changing them needs a
migration and code changes:

| Fixed | Values | Why |
|---|---|---|
| Stages | `not_started`, `in_progress`, `in_review`, `done` | The Done-requires-proof rule, the Weekly Review and the Timeline all depend on them. |
| Roles | `admin`, `lead`, `member` | Every permission rule is written in terms of these. |
| Teams | `senior`, `junior` | A Postgres enum (`team_kind`). To add one, e.g. `alumni`: `alter type public.team_kind add value 'alumni';` in a new migration, then add it to `TEAMS` in `src/lib/types.ts`. |

## Sharing improvements

Built something other Electrathon teams would like, such as a new page, a
better course template or a translation? Please open a pull request; see
[CONTRIBUTING.md](../CONTRIBUTING.md). Keep team-specific things (your name,
your tracks) in Club settings, not in the code, so the change works for every team.
