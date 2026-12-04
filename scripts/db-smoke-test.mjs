// Database smoke test: logs in as the seed users through the real Supabase API
// and checks that the database rules (RLS + triggers) behave as designed.
// Run:  npm run test:smoke   (needs .env filled in and seed.sql loaded)
// It puts back everything it changes.

import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY in .env')
  process.exit(1)
}

const PASSWORD = 'evwall-dev-123'
const T = {
  motorMount: 'b0000000-0000-4000-8000-000000000001', // Chris owns, in_progress, Build, proof required
  filmTest: 'b0000000-0000-4000-8000-000000000010', // Chris owns, in_progress, Media, proof optional
  weighIn: 'b0000000-0000-4000-8000-000000000005', // Chris owns, done, 1 proof
  sponsorPacket: 'b0000000-0000-4000-8000-000000000008', // Priya owns, Chris NOT on it
}

let failures = 0
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `\n      -> ${detail}` : ''}`)
  if (!ok) failures++
}

function client() {
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
async function loginAs(email) {
  const c = client()
  const { error } = await c.auth.signInWithPassword({ email, password: PASSWORD })
  if (error) throw new Error(`Login failed for ${email}: ${error.message}. Did you load supabase/seed.sql?`)
  return c
}

const anon = client()
const admin = await loginAs('admin@evwall.test')
const chris = await loginAs('member@evwall.test')
const priya = await loginAs('lead.outreach@evwall.test')
const jordan = await loginAs('lead.build@evwall.test')

try {
  console.log('\n-- Reading --')
  {
    const { data } = await anon.from('tracks').select('id')
    check('logged-out visitor sees 0 tracks', (data ?? []).length === 0, `saw ${data?.length}`)
  }
  {
    const { data } = await chris.from('tracks').select('id')
    check('member sees 4 tracks', data?.length === 4, `saw ${data?.length}`)
    const tasks = await chris.from('tasks').select('id')
    check('member sees all tasks', (tasks.data?.length ?? 0) >= 12, `saw ${tasks.data?.length}`)
    const sponsors = await chris.from('sponsors').select('id')
    check('member sees sponsor list', sponsors.data?.length >= 2)
    const contacts = await chris.from('sponsor_contacts').select('id')
    check('member CANNOT see sponsor contacts', (contacts.data ?? []).length === 0, `saw ${contacts.data?.length}`)
    const leadContacts = await priya.from('sponsor_contacts').select('id')
    check('lead CAN see sponsor contacts', leadContacts.data?.length >= 2, `saw ${leadContacts.data?.length}`)
  }

  console.log('\n-- Done requires proof --')
  {
    const { error } = await chris.from('tasks').update({ stage: 'done' }).eq('id', T.motorMount)
    check('owner cannot mark Done without proof (when required)', !!error && /proof/i.test(error.message), error?.message ?? 'no error')

    const proof = await chris
      .from('task_proof')
      .insert({ task_id: T.motorMount, kind: 'url', url: 'https://example.com/smoke', caption: 'smoke-test' })
      .select('id')
      .single()
    check('owner can add proof', !proof.error, proof.error?.message)

    const done = await chris.from('tasks').update({ stage: 'done' }).eq('id', T.motorMount).select('stage')
    check('owner CAN mark Done after adding proof', done.data?.[0]?.stage === 'done', done.error?.message)

    const optional = await chris.from('tasks').update({ stage: 'done' }).eq('id', T.filmTest).select('stage')
    check('task with optional proof CAN be marked Done without proof', optional.data?.[0]?.stage === 'done', optional.error?.message)

    const delLast = await chris.from('task_proof').delete().eq('id', proof.data?.id ?? '').select('id')
    check('cannot delete the only proof of a Done task', !!delLast.error, 'delete succeeded')
  }

  console.log('\n-- Member edit limits --')
  {
    const { error } = await chris.from('tasks').update({ title: 'hacked' }).eq('id', T.weighIn)
    check('owner cannot edit task title (leads only)', !!error, 'title change was allowed')

    const { data, error: e2 } = await chris
      .from('tasks')
      .update({ stage: 'in_progress' })
      .eq('id', T.sponsorPacket)
      .select('id')
    check("member cannot change stage of someone else's task", !e2 && (data ?? []).length === 0, `updated ${data?.length} rows`)

    const ins = await chris
      .from('tasks')
      .insert({ title: 'smoke-test task', track_id: (await chris.from('tracks').select('id').eq('slug', 'build').single()).data.id, owner_id: 'a0000000-0000-4000-8000-000000000004' })
    check('member cannot create tasks', !!ins.error, 'insert was allowed')

    const role = await chris.from('profiles').update({ role: 'admin' }).eq('id', 'a0000000-0000-4000-8000-000000000004')
    check('member cannot make themselves admin', !!role.error, 'role change was allowed')
  }

  console.log('\n-- Blocking --')
  {
    const { error } = await chris.rpc('block_task', { p_task_id: T.sponsorPacket, p_reason: 'smoke-test block' })
    check('any member can block any task', !error, error?.message)

    const { data } = await chris.from('tasks').update({ is_blocked: false }).eq('id', T.sponsorPacket).select('id')
    check("member cannot unblock someone else's task", (data ?? []).length === 0, 'unblock was allowed')

    const un = await priya.from('tasks').update({ is_blocked: false }).eq('id', T.sponsorPacket).select('is_blocked')
    check('owner/lead can unblock', un.data?.[0]?.is_blocked === false, un.error?.message)
  }

  console.log('\n-- Lead scope --')
  {
    const tracks = (await jordan.from('tracks').select('id, slug')).data
    const build = tracks.find((t) => t.slug === 'build').id
    const outreach = tracks.find((t) => t.slug === 'outreach').id
    const me = 'a0000000-0000-4000-8000-000000000002'

    const ok = await jordan.from('tasks').insert({ title: 'smoke-test task', track_id: build, owner_id: me }).select('id').single()
    check('Build lead can create a Build task', !ok.error, ok.error?.message)
    if (ok.data) {
      const del = await jordan.from('tasks').delete().eq('id', ok.data.id).select('id')
      check('Build lead can delete a Build task', del.data?.length === 1, del.error?.message)
    }
    const bad = await jordan.from('tasks').insert({ title: 'smoke-test task', track_id: outreach, owner_id: me })
    check('Build lead cannot create an Outreach task', !!bad.error, 'insert was allowed')
  }
} catch (e) {
  failures++
  console.error('\nTest crashed:', e.message)
} finally {
  // Put things back the way the seed left them (admin can do anything).
  await admin.from('tasks').update({ stage: 'in_progress' }).eq('id', T.motorMount)
  await admin.from('tasks').update({ stage: 'in_progress' }).eq('id', T.filmTest)
  await admin.from('task_proof').delete().eq('caption', 'smoke-test')
  await admin.from('tasks').update({ is_blocked: false, stage: 'not_started' }).eq('id', T.sponsorPacket)
  await admin.from('tasks').delete().eq('title', 'smoke-test task')
}

console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`)
process.exit(failures === 0 ? 0 : 1)
