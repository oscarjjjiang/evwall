// =============================================================================
// manage-members: the only server-side code in EVWall.
//
// Inviting, re-sending login links and deactivating accounts need Supabase's
// secret (service role) key, which must never be in the browser. This function
// holds it, checks the caller is an active admin, then does the privileged step.
//
// Invites return a one-time LINK instead of sending email, so it works without
// setting up an email provider: the admin pastes it into the club chat, DM, etc.
//
// Actions (POST JSON):
//   { action: "invite", email, full_name, role, team, track_ids[], redirect_to }
//   { action: "login_link", user_id, redirect_to }   -> new link for an existing member
//   { action: "deactivate", user_id }                -> blocks login, keeps their tasks
//   { action: "reactivate", user_id }
// =============================================================================
import { createClient } from 'jsr:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const ROLES = ['admin', 'lead', 'member']
const TEAMS = ['senior', 'junior']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (legacy) return legacy
  // Newer projects expose secret keys as JSON: {"default": "sb_secret_..."}
  const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}')
  return keys.default
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405)

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    // --- Who is calling? Must be a logged-in, active admin. ---
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
    if (!token) return json({ error: 'You need to be logged in.' }, 401)
    const { data: auth, error: authError } = await admin.auth.getUser(token)
    if (authError || !auth.user) return json({ error: 'You need to be logged in.' }, 401)

    const { data: caller } = await admin.from('profiles').select('role, is_active').eq('id', auth.user.id).single()
    if (caller?.role !== 'admin' || !caller.is_active) return json({ error: 'Only admins can manage members.' }, 403)

    const body = await req.json()

    switch (body.action) {
      case 'invite': {
        const email = String(body.email ?? '').trim().toLowerCase()
        const fullName = String(body.full_name ?? '').trim()
        const role = String(body.role ?? 'member')
        const team = String(body.team ?? 'senior')
        const trackIds: string[] = Array.isArray(body.track_ids) ? body.track_ids.map(String) : []
        if (!EMAIL_RE.test(email)) return json({ error: 'That doesn’t look like an email address.' }, 400)
        if (!fullName) return json({ error: 'Please enter their name.' }, 400)
        if (!ROLES.includes(role) || !TEAMS.includes(team)) return json({ error: 'Unknown role or team.' }, 400)

        const { data, error } = await admin.auth.admin.generateLink({
          type: 'invite',
          email,
          options: { data: { full_name: fullName }, redirectTo: body.redirect_to },
        })
        if (error) {
          const exists = /already|registered|exists/i.test(error.message)
          return json(
            { error: exists ? 'That email already has an account. Use “New login link” on their row instead.' : error.message },
            400,
          )
        }

        const userId = data.user.id
        // The signup trigger created the profile; now apply the admin's choices.
        const { error: pErr } = await admin.from('profiles').update({ full_name: fullName, role, team, is_active: true }).eq('id', userId)
        if (pErr) return json({ error: pErr.message }, 500)
        if (trackIds.length) {
          const { error: tErr } = await admin
            .from('track_members')
            .upsert(trackIds.map((track_id) => ({ profile_id: userId, track_id })))
          if (tErr) return json({ error: tErr.message }, 500)
        }
        return json({ link: data.properties.action_link, user_id: userId })
      }

      case 'login_link': {
        const { data: target, error } = await admin.auth.admin.getUserById(String(body.user_id))
        if (error || !target.user?.email) return json({ error: 'Member not found.' }, 404)
        const { data, error: linkErr } = await admin.auth.admin.generateLink({
          type: 'recovery',
          email: target.user.email,
          options: { redirectTo: body.redirect_to },
        })
        if (linkErr) return json({ error: linkErr.message }, 400)
        return json({ link: data.properties.action_link })
      }

      case 'deactivate':
      case 'reactivate': {
        const userId = String(body.user_id)
        if (userId === auth.user.id) return json({ error: 'You can’t deactivate yourself.' }, 400)
        const { data: target } = await admin.from('profiles').select('role').eq('id', userId).single()
        if (!target) return json({ error: 'Member not found.' }, 404)
        if (body.action === 'deactivate' && target.role === 'admin')
          return json({ error: 'Change their role from admin first.' }, 400)

        const active = body.action === 'reactivate'
        const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: active ? 'none' : '876000h' })
        if (error) return json({ error: error.message }, 400)
        await admin.from('profiles').update({ is_active: active }).eq('id', userId)
        return json({ ok: true })
      }

      default:
        return json({ error: 'Unknown action.' }, 400)
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500)
  }
})
