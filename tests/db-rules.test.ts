/**
 * Database rule tests: the real migrations + seed run in PGlite (Postgres compiled to
 * WebAssembly), then each test acts as one of the sample users, exactly as the app's
 * API calls would. Every test runs in a transaction that is rolled back, so tests are
 * independent. No Supabase project or network needed:  npm test
 */
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const ROOT = join(import.meta.dirname, '..')
const read = (...p: string[]) => readFileSync(join(ROOT, ...p), 'utf8')

// Sample users from supabase/seed.sql
const SAM = 'a0000000-0000-4000-8000-000000000001' // admin
const JORDAN = 'a0000000-0000-4000-8000-000000000002' // lead: Build
const PRIYA = 'a0000000-0000-4000-8000-000000000003' // lead: Outreach, Media
const CHRIS = 'a0000000-0000-4000-8000-000000000004' // member: Build, Media
const task = (n: number) => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const MOTOR_MOUNT = task(1) // Build, owner Chris, proof required, in progress
const CAR_WEIGHT = task(5) // Build, owner Chris, proof required, done with one proof
const PACKET = task(8) // Outreach, owner Priya

let db: PGlite

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(read('tests', 'supabase-stubs.sql'))
  for (const f of readdirSync(join(ROOT, 'supabase', 'migrations')).sort()) {
    await db.exec(read('supabase', 'migrations', f))
  }
  await db.exec(read('supabase', 'seed.sql'))
}, 120_000)

afterEach(async () => {
  await db.exec('rollback').catch(() => {})
})

type Result = { rows: Record<string, unknown>[]; count: number; error?: undefined } | { error: string; rows?: undefined; count?: undefined }

/** Start a rolled-back transaction acting as `uid` (or as a logged-out visitor). */
async function actAs(uid: string | 'anon') {
  await db.exec('begin')
  if (uid === 'anon') await db.exec('set local role anon')
  else await db.exec(`set local role authenticated; select set_config('request.jwt.claim.sub', '${uid}', true)`)
}
/** Run one statement inside its own savepoint so a failure doesn't abort the test's transaction. */
async function sql(query: string): Promise<Result> {
  await db.exec('savepoint s')
  try {
    const r = await db.query<Record<string, unknown>>(query)
    await db.exec('release savepoint s')
    return { rows: r.rows, count: r.affectedRows ?? r.rows.length }
  } catch (e) {
    await db.exec('rollback to savepoint s')
    return { error: (e as Error).message }
  }
}
/** Set up state as the database owner (bypasses RLS), inside the current transaction. */
async function asOwner(query: string) {
  await db.exec(`reset role; ${query}; set local role authenticated`)
}

describe('Done requires proof (only when the task asks for it)', () => {
  it('refuses Done on a proof-required task with no proof', async () => {
    await actAs(CHRIS)
    const r = await sql(`update tasks set stage = 'done' where id = '${MOTOR_MOUNT}'`)
    expect(r.error).toMatch(/proof/i)
  })

  it('allows Done once proof is attached', async () => {
    await actAs(CHRIS)
    expect((await sql(`insert into task_proof (task_id, kind, url) values ('${MOTOR_MOUNT}', 'url', 'https://example.com/cad')`)).error).toBeUndefined()
    const r = await sql(`update tasks set stage = 'done' where id = '${MOTOR_MOUNT}' returning stage`)
    expect(r.rows).toEqual([{ stage: 'done' }])
  })

  it('allows Done without proof when the task does not require it', async () => {
    await actAs(CHRIS)
    await asOwner(`update tasks set proof_required = false where id = '${MOTOR_MOUNT}'`)
    const r = await sql(`update tasks set stage = 'done' where id = '${MOTOR_MOUNT}' returning stage`)
    expect(r.rows).toEqual([{ stage: 'done' }])
  })

  it('refuses turning on "proof required" for a Done task with no proof', async () => {
    await actAs(JORDAN)
    await asOwner(`update tasks set proof_required = false, stage = 'done' where id = '${MOTOR_MOUNT}'`)
    const r = await sql(`update tasks set proof_required = true where id = '${MOTOR_MOUNT}'`)
    expect(r.error).toMatch(/proof/i)
  })

  it('refuses deleting the last proof of a Done proof-required task', async () => {
    await actAs(CHRIS)
    const r = await sql(`delete from task_proof where task_id = '${CAR_WEIGHT}'`)
    expect(r.error).toMatch(/proof/i)
  })
})

describe('Members', () => {
  it('can move their own task through stages', async () => {
    await actAs(CHRIS)
    const r = await sql(`update tasks set stage = 'in_review' where id = '${MOTOR_MOUNT}' returning stage`)
    expect(r.rows).toEqual([{ stage: 'in_review' }])
  })

  it('cannot edit other fields of their own task (title, dates, owner…)', async () => {
    await actAs(CHRIS)
    expect((await sql(`update tasks set title = 'hacked' where id = '${MOTOR_MOUNT}'`)).error).toBeTruthy()
    expect((await sql(`update tasks set owner_id = '${PRIYA}' where id = '${MOTOR_MOUNT}'`)).error).toBeTruthy()
  })

  it('cannot change someone else’s task', async () => {
    await actAs(CHRIS)
    const r = await sql(`update tasks set stage = 'done' where id = '${PACKET}'`)
    expect(r.count).toBe(0)
  })

  it('cannot create tasks', async () => {
    await actAs(CHRIS)
    const r = await sql(`insert into tasks (title, track_id, owner_id) select 'x', id, '${CHRIS}' from tracks where slug = 'build'`)
    expect(r.error).toBeTruthy()
  })

  it('cannot promote themselves', async () => {
    await actAs(CHRIS)
    const r = await sql(`update profiles set role = 'admin' where id = '${CHRIS}'`)
    expect(r.error ?? r.count).toBeTruthy() // either an error or blocked by the guard
    await db.exec('reset role')
    expect((await db.query(`select role from profiles where id = '${CHRIS}'`)).rows).toEqual([{ role: 'member' }])
  })

  it('can mark any task blocked, but not unblock someone else’s', async () => {
    await actAs(CHRIS)
    expect((await sql(`select block_task('${PACKET}', 'Waiting on printer')`)).error).toBeUndefined()
    const unblock = await sql(`update tasks set is_blocked = false where id = '${PACKET}'`)
    expect(unblock.count).toBe(0)
  })

  it('cannot see sponsor contact details', async () => {
    await actAs(CHRIS)
    expect((await sql(`select * from sponsor_contacts`)).rows).toEqual([])
  })

  it('can upload proof only into their own tasks’ folders', async () => {
    await actAs(CHRIS)
    expect((await sql(`insert into storage.objects (bucket_id, name) values ('task-proof', '${MOTOR_MOUNT}/a.jpg')`)).error).toBeUndefined()
    expect((await sql(`insert into storage.objects (bucket_id, name) values ('task-proof', '${PACKET}/a.jpg')`)).error).toBeTruthy()
  })
})

describe('Leads and admins', () => {
  it('a lead can create tasks in their own track only', async () => {
    await actAs(JORDAN)
    expect((await sql(`insert into tasks (title, track_id, owner_id) select 'x', id, '${JORDAN}' from tracks where slug = 'build'`)).error).toBeUndefined()
    expect((await sql(`insert into tasks (title, track_id, owner_id) select 'x', id, '${JORDAN}' from tracks where slug = 'outreach'`)).error).toBeTruthy()
  })

  it('a lead can edit any field of a task in their track', async () => {
    await actAs(JORDAN)
    const r = await sql(`update tasks set title = 'Motor mount v2' where id = '${MOTOR_MOUNT}' returning title`)
    expect(r.rows).toEqual([{ title: 'Motor mount v2' }])
  })

  it('a lead can see sponsor contacts', async () => {
    await actAs(PRIYA)
    expect((await sql(`select count(*)::int as n from sponsor_contacts`)).rows?.[0].n).toBeGreaterThan(0)
  })

  it('a part can only be set on tracks that use parts', async () => {
    await actAs(PRIYA)
    expect((await sql(`update tasks set car_part = 'Body' where id = '${PACKET}'`)).error).toBeTruthy()
  })

  it('an admin can change roles, but the last admin cannot be demoted', async () => {
    await actAs(SAM)
    expect((await sql(`update profiles set role = 'lead' where id = '${CHRIS}' returning role`)).rows).toEqual([{ role: 'lead' }])
    expect((await sql(`update profiles set role = 'member' where id = '${SAM}'`)).error).toBeTruthy()
  })
})

describe('Logged-out visitors', () => {
  it('cannot read any club data', async () => {
    await actAs('anon')
    for (const table of ['tasks', 'profiles', 'sponsors', 'meetings']) {
      expect((await sql(`select * from ${table}`)).error, table).toMatch(/permission denied/i)
    }
  })

  it('can read only the club name for the login page', async () => {
    await actAs('anon')
    expect((await sql(`select club_name from club_settings`)).rows?.length).toBe(1)
  })
})

describe('Seed data', () => {
  it('can be loaded twice without errors', async () => {
    await expect(db.exec(read('supabase', 'seed.sql'))).resolves.toBeDefined()
  })
})

describe('Removing the demo data (supabase/remove-demo-data.sql)', () => {
  const script = () => read('supabase', 'remove-demo-data.sql')

  it('refuses to run while the only admin is a demo account', async () => {
    await db.exec('begin')
    await expect(db.exec(script())).rejects.toThrow(/admin first/i)
  })

  it('removes demo people, tasks, sponsors and meetings but keeps your admin and the courses', async () => {
    await db.exec('begin')
    const me = 'f0000000-0000-4000-8000-000000000001'
    await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${me}', 'coach@school.org', '{"full_name":"Coach"}')`)
    await db.exec(`update profiles set role = 'admin' where id = '${me}'`)
    await db.exec(script())
    const count = async (q: string) => Number((await db.query<{ n: number }>(`select count(*)::int as n from ${q}`)).rows[0].n)
    expect(await count(`profiles`)).toBe(1)
    expect(await count(`tasks`)).toBe(0)
    expect(await count(`sponsors`)).toBe(0)
    expect(await count(`meetings`)).toBe(0)
    expect(await count(`courses`)).toBe(4)
    expect(await count(`tracks`)).toBe(4)
  })
})
