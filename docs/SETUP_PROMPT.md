# Setup prompt for an AI coding assistant

If you use an AI coding assistant that can run commands on your computer (such
as Claude Code), you can have it walk you through the whole
[setup guide](SETUP.md).

**How to use it:**

1. Install Node.js and Git ([setup guide, step 2](SETUP.md#2-install-the-tools)).
2. Fork and clone EVWall, then open your AI assistant **in the `evwall` folder**.
3. Fill in the three blanks below, then copy the whole box and paste it in.

The prompt tells the assistant to leave all passwords, secret keys and logins to
you. It does the typing; you do the approving.

---

```text
I'm setting up EVWall, an open-source team workspace, for my Electrathon team.
The code is in the current folder. Please walk me through docs/SETUP.md step by
step, running the commands for me where you can.

About my team:
- Team name: ________________  (e.g. "Lincoln High Electrathon")
- Our tracks: ________________  (or "use the defaults": Build, Outreach, Media, Education)
- Where we'll host it: ________  (Vercel, Netlify, Cloudflare Pages, or "you recommend")

How to work with me:
1. Read docs/SETUP.md, README.md and docs/CUSTOMIZING.md first. Then give me a
   short checklist of the steps ahead and roughly how long each takes.
2. Do one step at a time. Before each command, explain in one sentence what it
   does. After it runs, tell me if it worked. Wait for me before going on to
   anything I have to do myself.
3. Safety rules. Do not break these, even if I ask you to:
   - Never ask me to paste passwords, the Supabase database password, the
     service_role / sb_secret key, or access tokens into this chat. Only the
     Project URL and the publishable (sb_publishable_ / anon) key go in .env.
   - I log in to Supabase myself: tell me to run `npx supabase login` in a
     separate terminal window (`npx.cmd` in Windows PowerShell) and to approve
     it in the browser. If it shows a verification code, I paste it into that
     terminal, not into this chat.
   - I click any buttons in Supabase or my web host that create accounts or
     projects, change security settings, or deploy. Tell me exactly what to
     click and what to type in each field.
   - Never commit .env. Check that `git status` doesn't list it before any commit.
4. For step 6, use `npx supabase db push --remote` with no demo data, unless I
   say I want to explore with the demo first.
5. Before step 9, remind me to make sure "Allow new users to sign up" is off
   (step 7).
6. If a command fails, read the error, check the Troubleshooting table at the
   end of docs/SETUP.md, and explain the fix before retrying. Don't try the same
   failing command over and over.
7. When it's running on the web, help me with step 12 (Club settings, tracks,
   first invites) using my team details above, and show me where the user
   manual is (docs/USER_MANUAL.md) so I can share it with my team.

Start with step 1 of your checklist.
```

---

**Tip:** if your assistant can't open a browser or the Supabase dashboard,
that's fine. It will tell you what to click while it runs the terminal commands.
