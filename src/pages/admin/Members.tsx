import { useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, Field, Input, PageHeader, Section, Select, cx } from '../../components/ui'
import { friendlyError } from '../../lib/errors'
import { useDirectory } from '../../lib/session'
import { supabase } from '../../lib/supabase'
import { ROLES, TEAMS, type Profile, type Role, type Team } from '../../lib/types'

const redirectTo = () => `${window.location.origin}/set-password`

/** Call the manage-members Edge Function and unwrap its { error } responses. */
async function manage(body: Record<string, unknown>): Promise<{ link?: string }> {
  const { data, error } = await supabase.functions.invoke('manage-members', { body })
  if (error) {
    // Non-2xx responses carry our friendly message in the JSON body.
    const ctx = (error as { context?: Response }).context
    const msg = ctx ? (await ctx.json().catch(() => null))?.error : null
    throw new Error(msg ?? error.message)
  }
  return data
}

function LinkBox({ name, link, onClose }: { name: string; link: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  return (
    <Alert tone="success">
      <p className="font-medium">Login link for {name} is ready.</p>
      <p className="mt-1">
        Send it to them privately (chat, DM, email). It works <b>once</b>, and they’ll choose a password after opening it.
      </p>
      <div className="mt-2 flex gap-2">
        <input readOnly value={link} className="min-w-0 flex-1 rounded border border-green-300 bg-white px-2 py-1 font-mono text-xs" onFocus={(e) => e.target.select()} aria-label="Login link" />
        <Button
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(link)
            setCopied(true)
          }}
        >
          {copied ? 'Copied ✓' : 'Copy'}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Done
        </Button>
      </div>
    </Alert>
  )
}

export default function Members() {
  const { profiles, tracks, members, me, reload } = useDirectory()
  const [form, setForm] = useState({ email: '', full_name: '', role: 'member' as Role, team: 'senior' as Team, track_ids: [] as string[] })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [link, setLink] = useState<{ name: string; link: string } | null>(null)
  const [showInactive, setShowInactive] = useState(false)

  const memberTracks = (pid: string) => new Set(members.filter((m) => m.profile_id === pid).map((m) => m.track_id))

  async function invite(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await manage({ action: 'invite', ...form, redirect_to: redirectTo() })
      setLink({ name: form.full_name, link: res.link! })
      setForm({ email: '', full_name: '', role: 'member', team: 'senior', track_ids: [] })
      await reload()
    } catch (err) {
      setError(friendlyError(err))
    }
    setBusy(false)
  }

  async function act(fn: () => PromiseLike<unknown>) {
    setError(null)
    try {
      await fn()
      await reload()
    } catch (err) {
      setError(friendlyError(err))
    }
  }

  const update = (p: Profile, patch: Partial<Pick<Profile, 'role' | 'team'>>) =>
    act(async () => {
      const { error } = await supabase.from('profiles').update(patch).eq('id', p.id)
      if (error) throw error
    })

  const toggleTrack = (p: Profile, trackId: string, on: boolean) =>
    act(async () => {
      const { error } = on
        ? await supabase.from('track_members').insert({ profile_id: p.id, track_id: trackId })
        : await supabase.from('track_members').delete().eq('profile_id', p.id).eq('track_id', trackId)
      if (error) throw error
    })

  const visible = profiles.filter((p) => showInactive || p.is_active)

  return (
    <>
      <PageHeader title="Members" subtitle="Invite people, and set their role, team and tracks." />
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}
      {link && <div className="mb-4"><LinkBox {...link} onClose={() => setLink(null)} /></div>}

      <Section title="Invite a member">
        <Card className="p-5">
          <form onSubmit={invite} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Name" htmlFor="inv-name">
              <Input id="inv-name" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
            </Field>
            <Field label="Email" htmlFor="inv-email">
              <Input id="inv-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </Field>
            <Field label="Role" htmlFor="inv-role">
              <Select id="inv-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </Select>
            </Field>
            <Field label="Team" htmlFor="inv-team">
              <Select id="inv-team" value={form.team} onChange={(e) => setForm({ ...form, team: e.target.value as Team })}>
                {TEAMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </Select>
            </Field>
            <fieldset className="sm:col-span-2 lg:col-span-3">
              <legend className="mb-1 text-sm font-medium text-slate-800">Tracks</legend>
              <div className="flex flex-wrap gap-2">
                {tracks.map((t) => {
                  const on = form.track_ids.includes(t.id)
                  return (
                    <label key={t.id} className={cx('cursor-pointer rounded-full border px-3 py-1 text-sm', on ? 'text-[#fff]' : 'bg-white text-slate-700')} style={on ? { backgroundColor: t.color, borderColor: t.color } : undefined}>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={on}
                        onChange={() => setForm({ ...form, track_ids: on ? form.track_ids.filter((x) => x !== t.id) : [...form.track_ids, t.id] })}
                      />
                      {t.name}
                    </label>
                  )
                })}
              </div>
              <p className="mt-1 text-xs text-slate-500">A lead leads every track they’re in.</p>
            </fieldset>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">{busy ? 'Creating…' : 'Create invite link'}</Button>
            </div>
          </form>
        </Card>
      </Section>

      <Section
        title={`People (${visible.length})`}
        actions={
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> Show deactivated
          </label>
        }
      >
        <div className="space-y-3">
          {visible.map((p) => {
            const mine = memberTracks(p.id)
            const self = p.id === me.id
            return (
              <Card key={p.id} className={cx('p-4', !p.is_active && 'opacity-60')}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900">
                      {p.full_name} {self && <Badge>you</Badge>} {!p.is_active && <Badge tone="red">deactivated</Badge>}
                    </p>
                    <p className="truncate text-sm text-slate-500">{p.email}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Select aria-label={`Role for ${p.full_name}`} className="w-auto" value={p.role} onChange={(e) => update(p, { role: e.target.value as Role })}>
                      {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </Select>
                    <Select aria-label={`Team for ${p.full_name}`} className="w-auto" value={p.team} onChange={(e) => update(p, { team: e.target.value as Team })}>
                      {TEAMS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </Select>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {tracks.map((t) => {
                      const on = mine.has(t.id)
                      return (
                        <button
                          key={t.id}
                          onClick={() => toggleTrack(p, t.id, !on)}
                          aria-pressed={on}
                          className={cx('rounded-full border px-2.5 py-0.5 text-xs', on ? 'text-[#fff]' : 'bg-white text-slate-500')}
                          style={on ? { backgroundColor: t.color, borderColor: t.color } : undefined}
                        >
                          {t.name}
                        </button>
                      )
                    })}
                  </div>
                  {!self && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" onClick={() => act(async () => {
                        const res = await manage({ action: 'login_link', user_id: p.id, redirect_to: redirectTo() })
                        setLink({ name: p.full_name, link: res.link! })
                      })}>
                        New login link
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => act(() => manage({ action: p.is_active ? 'deactivate' : 'reactivate', user_id: p.id }))}>
                        {p.is_active ? 'Deactivate' : 'Reactivate'}
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      </Section>
    </>
  )
}
