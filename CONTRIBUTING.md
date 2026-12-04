# Contributing

Thanks for helping make EVWall better for Electrathon teams! Bug reports, ideas,
docs fixes and code are all welcome.

## Reporting a problem or idea

[Open an issue](https://github.com/oscarjjjiang/evwall/issues) with what you
expected, what happened, and steps to reproduce it. **Never include keys,
passwords or your team's private data.**

## Working on the code

```sh
npm install
cp .env.example .env     # your own Supabase project (see docs/SETUP.md)
npm run dev
npm test                 # must pass before a pull request
npm run typecheck
```

Guidelines:

- **Keep it general.** EVWall is used by many teams. Team-specific things (names,
  tracks, colours) belong in Club settings, not in the code.
- **Rules go in the database.** If a change affects who can do what, enforce it
  with RLS or a trigger in a migration, not only in the UI, and add a test to
  `tests/db-rules.test.ts`.
- **Never edit an existing migration.** Add a new file in `supabase/migrations/`
  with a later timestamp, then regenerate types:
  `npx supabase gen types typescript --remote > src/lib/database.types.ts`.
- **Beginner-friendly UI.** Every empty page should tell a new member what to do next.
- Keep pull requests focused: one feature or fix each, with a short description
  and a screenshot for UI changes.

## Code of conduct

Be kind and patient. Many contributors are students learning as they go.
