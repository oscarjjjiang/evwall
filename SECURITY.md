# Security

## Reporting a vulnerability

Please **don't** open a public issue. Use GitHub's
[private vulnerability reporting](https://github.com/oscarjjjiang/evwall/security/advisories/new)
with a description and steps to reproduce. I'll reply as soon as I can.

## Keeping your team's copy safe

- Put only the **publishable** (anon) key in `.env` or your host's settings.
  Never use the `service_role` / `sb_secret_…` key in the app.
- Keep **Allow new users to sign up** turned off in Supabase Auth: every
  logged-in user can read your board.
- If you loaded the demo data, run `supabase/remove-demo-data.sql` before real
  members join. The demo password is public.
- Deactivate members who leave the team (Members page).
