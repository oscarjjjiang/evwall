# EVWall ⚡

[![CI](https://github.com/oscarjjjiang/evwall/actions/workflows/ci.yml/badge.svg)](https://github.com/oscarjjjiang/evwall/actions/workflows/ci.yml)
[![CodeQL](https://github.com/oscarjjjiang/evwall/actions/workflows/codeql.yml/badge.svg)](https://github.com/oscarjjjiang/evwall/actions/workflows/codeql.yml)
[![Release](https://img.shields.io/github/v/release/oscarjjjiang/evwall)](https://github.com/oscarjjjiang/evwall/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ecf8e?logo=supabase&logoColor=white)

**An open-source workspace that keeps Electrathon teams organized, accountable
and on schedule, from the first sketch to race day.**

EVWall brings all of a team's work (building the car, winning sponsors,
sharing the story, training new members) into one shared plan:

- **Tasks** give every piece of work an owner, a deadline and a clear picture of
  "done", so nothing falls through the cracks and finished work comes with proof.
- **Timeline** lays every track's work side by side, so the team sees what's
  coming and catches delays before race day.
- **Info hub** keeps meetings, sponsors and training in one place, so nobody has
  to dig through group chats.

> A brand-new member can log in on day one and know exactly
> **what to work on, who to ask, and what "done" looks like.**

Created at **WOSS Electrathon** by the club's VP and his team, and shaped so any
Electrathon team can make it its own.

![Board](docs/images/board.jpg)

## What it does

| | |
|---|---|
| **My Tasks** | After login, members see their own tasks first, grouped by stage, with one-click ← → to move them along. |
| **Board** | Every task across all tracks. Filter by track, stage, owner, team, blocked; columns or list. |
| **Task page** | "What done looks like", stage stepper, owner, proof (photos, files, links), *Blocked* with a reason, linked tasks in other tracks, full history. |
| **Timeline** | One shared Gantt chart of every track, colour-coded, with arrows between linked tasks. |
| **Weekly Review** | Your meeting agenda: blocked first, then overdue, then due this week, then what got finished. One click copies it as text. |
| **Hub** | Upcoming meetings, sponsor list, and your training courses (CAD → Simulation → Electronics → Design report). |
| **Sponsors** | For each sponsor, every task their support made possible, plus a one-click progress update to email them. |
| **Proof** | Attach a photo, file or link. Any task can be set to *require* proof before it can be marked Done, enforced by the database. |
| **Your team, your way** | Club name, tracks, colours, week start and course modules are all set in the app. Light, dark or auto colour mode. Works on phones. |

<p>
  <img src="docs/images/task.jpg" width="49%" alt="Task page" />
  <img src="docs/images/timeline.jpg" width="49%" alt="Timeline" />
</p>
<p>
  <img src="docs/images/review.jpg" width="49%" alt="Weekly review" />
  <img src="docs/images/dark.jpg" width="49%" alt="Dark mode" />
</p>

## Get it for your team

Each team runs its **own copy**: your own free [Supabase](https://supabase.com)
project for the data, and a free web host for the app. No other team can see
your team's data.

| Guide | For |
|---|---|
| 📘 **[Setup guide](docs/SETUP.md)** | Step by step, from zero to your team logging in (about an hour, no coding needed). |
| 🤖 **[Setup prompt](docs/SETUP_PROMPT.md)** | Paste into an AI coding assistant to be walked through the setup. |
| 📗 **[User manual](docs/USER_MANUAL.md)** | How members, leads and admins use every page. Share it with your team. |
| 🎨 **[Customizing](docs/CUSTOMIZING.md)** | Tracks, colours, courses and more, in the app or in the code. |
| 🛠️ **[Architecture](docs/ARCHITECTURE.md)** | How it's built and why: data model, permissions, decisions. |

Quick start for developers:

```sh
git clone https://github.com/oscarjjjiang/evwall.git && cd evwall
npm install
cp .env.example .env        # add your Supabase URL + publishable key
npm run dev                 # http://localhost:5173
```

## Built with

React 19 + Vite + TypeScript, React Router, Tailwind CSS 4, and Supabase
(Postgres, Auth, Storage, Row Level Security). Timeline by
[frappe-gantt](https://github.com/frappe/gantt). There's no separate server:
the browser talks to Supabase directly, and **every permission rule lives in the
database**, so it holds no matter what app or tool connects.

## Who can do what

| Who | Can |
|---|---|
| Logged out | Nothing (sign-up is invite-only) |
| Member | See everything except sponsor contact details; move **their own** tasks through stages; add proof; mark **any** task blocked |
| Lead | Everything above, plus create, assign and edit tasks **in their tracks**; see sponsor contacts; manage meetings (leads of the education track also manage courses) |
| Admin | Everything: members and roles, tracks, club settings, sponsors |

## Tests

```sh
npm test               # 43 tests, offline, about 5 seconds
npm run test:smoke     # key rules checked against your real Supabase project (needs the demo data)
```

`npm test` runs every database migration inside **PGlite** (Postgres compiled to
WebAssembly), then acts as each sample user to check the permission rules, plus
unit tests for dates, the Weekly Review and the Timeline. GitHub Actions runs
them on every push.

## Project layout

```
supabase/migrations/   schema, rules and permissions, applied in filename order
supabase/seed.sql      demo data: 5 sample logins, tasks, sponsors, meetings, courses
supabase/remove-demo-data.sql   removes the demo once your team is set up
supabase/functions/    manage-members Edge Function (invites, login links, deactivate)
src/pages/             one file per screen
src/lib/               data helpers (dates, review grouping, timeline, theme…)
tests/                 database rule tests (PGlite)
docs/                  setup guide, user manual, customizing, architecture
```

## Roadmap

- An MCP server so AI assistants can create and assign tasks and write weekly or
  monthly progress summaries for sponsors. The activity log (`task_events`) and
  database-level rules are already designed for it.

Ideas and pull requests from other Electrathon teams are very welcome: see
[CONTRIBUTING.md](CONTRIBUTING.md) and the [open issues](https://github.com/oscarjjjiang/evwall/issues).
Release notes are in [CHANGELOG.md](CHANGELOG.md).

## Credits

EVWall was first developed at **WOSS Electrathon** by the club's VP and his
team, to run their own car build, and then opened up for every Electrathon team.

## License

[MIT](LICENSE) © 2026 oscar jiang. Free to use, change and share, including for
your school or team.
