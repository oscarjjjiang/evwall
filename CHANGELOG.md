# Changelog

All notable changes to EVWall. Versions follow [Semantic Versioning](https://semver.org).

## [1.0.0] - 2026-12-05

First public release. Originated at WOSS Electrathon; opened up for every Electrathon team.

### Features
- **My Tasks:** your own tasks by stage, with one-click stage moves and "who to ask" for each of your tracks.
- **Board:** every task across all tracks, filterable by track, stage, owner, team and blocked; columns or list; shareable filtered views.
- **Task page:** "What done looks like", stage stepper, proof gallery, blocked flag with a reason, cross-track links and a full activity history.
- **Proof:** photos, files or links on any task; tasks can require proof before Done, enforced by the database.
- **Timeline:** one shared Gantt chart of every track, colour-coded, with arrows between linked tasks.
- **Weekly Review:** blocked, overdue, due this week and recently finished, copyable as a meeting agenda.
- **Hub:** meetings, sponsors and training courses (CAD → Simulation → Electronics → Design report).
- **Sponsors:** every task each sponsor's support made possible, plus a one-click progress update.
- **Members:** invite links, roles (admin / lead / member), teams, tracks, deactivation.
- **Club settings:** club name, tagline, week start, and fully configurable tracks.
- Light, dark and auto colour modes; phone-friendly layout.

### Security
- All permission rules live in Postgres (Row Level Security, guard triggers), so they hold for any client.
- Invite-only sign-up; the secret key only exists inside the `manage-members` Edge Function.
- Private proof storage served through short-lived signed URLs.

### Developer
- 43 automated tests, including database-rule tests that run every migration in PGlite.
- GitHub Actions CI, CodeQL scanning and Dependabot.
- Full setup guide, user manual, customizing guide, architecture notes and an AI-assistant setup prompt.

[1.0.0]: https://github.com/oscarjjjiang/evwall/releases/tag/v1.0.0
