# Setup guide

This guide takes your Electrathon team from nothing to everyone logging in to
your own copy of EVWall. No coding is needed: you'll copy a few commands and
click through two websites.

**Time:** about an hour the first time.
**Cost:** $0. Supabase's free plan and a free web host are plenty for a team.
**Who should do it:** one person who will become the first **admin**, usually a
team captain, lead or teacher advisor.

> **Prefer to be guided?** Paste the [setup prompt](SETUP_PROMPT.md) into an AI
> coding assistant (such as Claude Code) and it will walk you through these
> same steps.

## Contents

1. [What you'll end up with](#1-what-youll-end-up-with)
2. [Install the tools](#2-install-the-tools)
3. [Get the code](#3-get-the-code)
4. [Create your Supabase project](#4-create-your-supabase-project)
5. [Connect the app to your project](#5-connect-the-app-to-your-project)
6. [Create the database](#6-create-the-database)
7. [Lock down sign-up](#7-lock-down-sign-up)
8. [Deploy the invite function](#8-deploy-the-invite-function)
9. [Make yourself the first admin](#9-make-yourself-the-first-admin)
10. [Run it on your computer](#10-run-it-on-your-computer)
11. [Put it on the web](#11-put-it-on-the-web)
12. [Set up your team](#12-set-up-your-team)
13. [Remove the demo data](#13-remove-the-demo-data-if-you-loaded-it)
14. [Keeping it running](#14-keeping-it-running)
15. [Troubleshooting](#15-troubleshooting)

---

## 1. What you'll end up with

```
 Your team's phones & laptops
            │
            ▼
   Web host (Vercel / Netlify / Cloudflare Pages)
   serves the EVWall app: https://your-team.vercel.app
            │
            ▼
   Your Supabase project
   ├─ Database   tasks, tracks, sponsors… + all permission rules
   ├─ Auth       logins (invite-only)
   ├─ Storage    proof photos and files (private)
   └─ Function   manage-members: creates invite links
```

Your data lives only in **your** Supabase project. Other teams using EVWall have
their own separate projects.

## 2. Install the tools

You need these on the computer you set up from:

| Tool | Get it | Check it works |
|---|---|---|
| **Node.js** 20 or newer (LTS) | <https://nodejs.org> | `node -v` |
| **Git** | <https://git-scm.com> | `git --version` |
| **A GitHub account** | <https://github.com> | needed to host the app for free |

You do **not** need Docker. The Supabase command-line tool is run through `npx`,
so nothing else needs installing.

> **Windows + PowerShell:** if you see *"running scripts is disabled on this
> system"*, type `npx.cmd` instead of `npx` and `npm.cmd` instead of `npm` in every
> command below. Or use **Command Prompt** or **Git Bash**, where plain
> `npx` works.

## 3. Get the code

Make your own copy on GitHub so you can deploy it and pull future updates:

1. Open <https://github.com/oscarjjjiang/evwall> and click **Fork** (top right).
   Keep the name `evwall`.
2. Download your fork and install its packages:

   ```sh
   git clone https://github.com/YOUR-GITHUB-NAME/evwall.git
   cd evwall
   npm install
   ```

## 4. Create your Supabase project

1. Sign up at <https://supabase.com> ("Continue with GitHub" is easiest).
2. Click **New project**.
   - **Organization:** create one for your team, e.g. "Lincoln High Electrathon". The Free plan is fine.
   - **Project name:** `evwall`
   - **Database password:** click **Generate a password**. You won't need it for
     this guide; Supabase keeps it, and you can reset it later under
     *Project Settings → Database*.
   - **Region:** the one closest to your school.
3. Wait a minute or two while it says *Setting up project*.

## 5. Connect the app to your project

1. In Supabase, open **Project Settings → API Keys** (or click **Connect** at the top).
2. Copy two values:
   - **Project URL**, like `https://abcdefghijklmnop.supabase.co`
   - The **publishable** key (`sb_publishable_…`). On older projects it's called
     the **anon public** key.
3. In the `evwall` folder, copy `.env.example` to a new file called `.env`:

   ```sh
   cp .env.example .env        # Windows Command Prompt: copy .env.example .env
   ```

4. Open `.env` in any text editor and paste the two values:

   ```
   VITE_SUPABASE_URL=https://abcdefghijklmnop.supabase.co
   VITE_SUPABASE_ANON_KEY=sb_publishable_...
   ```

> ⚠️ **Never** put the `service_role` or `sb_secret_…` key in `.env`, in the
> code, or in a chat. Anything in `.env` that starts with `VITE_` is sent to
> every browser. The publishable key is safe to share because the database's
> rules decide what each person can see.

`.env` is already in `.gitignore`, so it won't be uploaded to GitHub.

## 6. Create the database

1. **Log the command-line tool in to Supabase.** This opens your browser to
   approve it. Run it in a normal terminal window (not inside an editor's
   built-in AI chat, which can't show the prompt):

   ```sh
   npx supabase login
   ```

   If it asks for a verification code, copy it from the browser page and paste
   it into the **terminal**.

2. **Link this folder to your project.** Your *project ref* is the
   `abcdefghijklmnop` part of your Project URL:

   ```sh
   npx supabase link --project-ref abcdefghijklmnop
   ```

3. **Create all the tables and rules.** Pick one:

   **A. Empty, ready for your team (recommended)**
   ```sh
   npx supabase db push --remote
   ```

   **B. With demo data to explore first:** 5 sample logins, 12 tasks,
   sponsors, meetings and 4 starter courses.
   ```sh
   npx supabase db push --remote --include-seed
   ```
   Every sample login uses the password `evwall-dev-123` (for example
   `admin@evwall.test`). That password is public, so remove the demo data
   before your team joins ([step 13](#13-remove-the-demo-data-if-you-loaded-it)).

   You'll see each migration file being applied, ending with
   **Finished supabase db push**.

> **Why `--remote`?** Without it, the tool looks for a Supabase copy running
> on your own computer in Docker, which this guide doesn't use.

## 7. Lock down sign-up

Everyone who can log in can read your team's board, so only people you invite
should be able to create an account.

1. Supabase → **Authentication → Sign In / Providers**.
2. Turn **off** *Allow new users to sign up*, then click **Save**.
3. While you're in **Authentication**, open **URL Configuration** and set:
   - **Site URL:** `http://localhost:5173` for now (you'll change it in [step 11](#11-put-it-on-the-web))
   - **Redirect URLs:** add `http://localhost:5173/**`

Invites still work: admins create them from inside EVWall (next step).

## 8. Deploy the invite function

Creating invite links needs Supabase's secret key, which must never be in the
browser. So EVWall uses a tiny **Edge Function** that runs on Supabase's
servers, checks the person asking is an admin, and only then creates the link.

```sh
npx supabase functions deploy manage-members --no-verify-jwt --use-api
```

- `--use-api` builds it on Supabase's servers, so no Docker is needed.
- `--no-verify-jwt` is expected: the function does its own, stricter check
  (*is this a logged-in, active admin?*) and refuses everyone else.

Supabase gives the function its secret key automatically; you don't paste it
anywhere.

## 9. Make yourself the first admin

1. Supabase → **Authentication → Users → Add user → Create new user**.
2. Enter **your** email and a password you'll remember, and tick
   **Auto Confirm User**. Click **Create user**.
3. Supabase → **SQL Editor → New query**. Paste this, with your email, and click **Run**:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@yourschool.org';
   ```

   It should say **Success. 1 row affected**. If it's 0 rows, check the email
   matches exactly.

Everyone after you joins through invites in the app, so you only do this once.

## 10. Run it on your computer

```sh
npm run dev
```

Open <http://localhost:5173> and log in with the account from step 9. As an
admin with a brand-new club you'll see a **🏁 Set up your Electrathon team**
checklist on your home page.

Optional health check, which uses the demo logins, so only works if you chose
**B** in step 6:

```sh
npm run test:smoke      # should end with "All checks passed."
```

To try it from your phone on the same Wi-Fi: `npm run dev -- --host`, then open
the *Network* address it prints.

## 11. Put it on the web

Any static host works. Here is **Vercel** (free); Netlify and Cloudflare Pages are
almost identical, and EVWall already includes the files each one needs
(`vercel.json`, `public/_redirects`).

1. Go to <https://vercel.com>, sign in with GitHub, click **Add New → Project**
   and import your `evwall` fork.
2. Vercel detects Vite. Check these settings:
   - **Build command:** `npm run build`
   - **Output directory:** `dist`
3. Open **Environment Variables** and add the same two values as your `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click **Deploy**. You'll get an address like `https://evwall-yourteam.vercel.app`.
5. **Tell Supabase about the new address**, or login links won't work.
   Supabase → **Authentication → URL Configuration**:
   - **Site URL:** `https://evwall-yourteam.vercel.app`
   - **Redirect URLs:** add `https://evwall-yourteam.vercel.app/**`, and keep
     `http://localhost:5173/**` for testing on your computer.

From now on, every time you push to your fork's `main` branch, Vercel rebuilds
the site automatically.

<details>
<summary><b>Netlify</b> or <b>Cloudflare Pages</b> instead</summary>

- **Netlify:** *Add new site → Import an existing project*, pick your fork. Build
  command `npm run build`, publish directory `dist`. Add the two environment
  variables under *Site configuration → Environment variables*, then redeploy.
- **Cloudflare Pages:** *Workers & Pages → Create → Pages → Connect to Git*. Framework
  preset **Vite** (build `npm run build`, output `dist`). Add the two variables
  under *Settings → Environment variables*.

Then do step 5 above with your new address.
</details>

## 12. Set up your team

Log in to your live site as the admin and follow the checklist on your home
page. In short:

1. **Club settings:** your team's name and tagline, the day your week starts,
   and your **tracks**. The defaults are Build, Outreach, Media and Education;
   rename, recolour, reorder, add or delete them to match how your team works.
2. **Members → Invite:** enter a person's name and email, pick their role
   (member, lead or admin), team (senior or junior) and tracks, and click
   **Create invite link**. Send the link to them however your team talks
   (text, Discord, school email). They open it, choose a password, and they're in.
   - A **lead** leads every track they're in.
   - Links expire after **1 hour** by default and work once. Use **New login
     link** on the Members page to make a fresh one. To give people longer,
     raise *Email OTP Expiration* (up to 24 hours) under Supabase →
     **Authentication → Sign In / Providers → Email**.
3. **Create the first tasks** (leads and admins: **+ New task** on the Board).
   Write a clear *What done looks like* for each one.
4. **Hub:** add your next meeting, your sponsors, and edit the course modules.

Share the [user manual](USER_MANUAL.md) with your team.

## 13. Remove the demo data (if you loaded it)

Only needed if you chose **B** in step 6. First make sure **your own** account
is an admin (step 9). Then Supabase → **SQL Editor**, paste the contents of
[`supabase/remove-demo-data.sql`](../supabase/remove-demo-data.sql) and click **Run**.

It deletes the 5 sample logins and their tasks, sponsors and meetings. It keeps
your account, your tracks and settings, and the 4 starter courses (edit or
delete those on the Hub). It refuses to run if it would leave the team without
an admin.

## 14. Keeping it running

**Free plan pauses.** Supabase pauses free projects after about a week with no
activity (for example over summer). If EVWall stops loading, open your project
in the Supabase dashboard and click **Restore project**. Your data is kept.

**Storage.** Proof files are limited to 10 MB each (photos, PDFs). The free plan
has 1 GB of storage, which is thousands of phone photos.

**"Forgot password" emails.** Supabase's built-in email service only sends to
your Supabase organization's own members and is heavily rate-limited. Two options:
- Easiest: an admin clicks **New login link** for that person on the **Members**
  page and sends it to them.
- For self-service resets: connect a free email provider under
  **Project Settings → Authentication → SMTP Settings** (for example Resend or Brevo).

**Getting EVWall updates.** On your fork's GitHub page, click **Sync fork**, then
on your computer:

```sh
git pull
npm install
npx supabase db push --remote                                            # applies any new database migrations
npx supabase functions deploy manage-members --no-verify-jwt --use-api   # only if the function changed
```

Your web host redeploys automatically when your fork's `main` changes.

**New school year.** Deactivate graduates on the **Members** page (their tasks
and history stay), invite new members, and promote next year's leads.

## 15. Troubleshooting

| Problem | Fix |
|---|---|
| `running scripts is disabled on this system` (PowerShell) | Use `npx.cmd` / `npm.cmd`, or Command Prompt / Git Bash. |
| `supabase login` says *Cannot use automatic login flow inside non-TTY environments* | Run it in a normal terminal window, not an editor's chat or task runner. |
| `db push` says *Cannot connect to the Docker daemon* | Add `--remote` to the command. |
| The app shows *Missing VITE_SUPABASE_URL…* | `.env` is missing or misnamed (it must be exactly `.env` in the project folder). Restart `npm run dev` after editing it. On a host: add the two environment variables and redeploy. |
| Login works locally but invite links open `localhost` or say *redirect not allowed* | Step 11.5: set the Site URL and add `https://your-site/**` to Redirect URLs. |
| **Create invite link** says the function failed or wasn't found | Deploy it (step 8). Make sure you're logged in as an **admin**. |
| A page you opened directly (e.g. `/board`) shows *404* on your host | The host isn't using the included rewrite files: Vercel uses `vercel.json`, Netlify and Cloudflare use `public/_redirects`. Redeploy from the latest code. |
| *permission denied* errors everywhere | The `api_grants` migration didn't run. Run `npx supabase db push --remote` again. |
| Everything stopped loading after a break | The free project paused: restore it in the Supabase dashboard (step 14). |
| Can't mark a task Done | That task requires proof. Add a photo, file or link with **📎 Proof** first. |

Still stuck? [Open an issue](https://github.com/oscarjjjiang/evwall/issues) and
include the exact error message (never your keys or passwords).
