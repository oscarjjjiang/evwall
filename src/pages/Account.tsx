import { useState, type FormEvent } from 'react'
import { Alert, Badge, Button, Card, Field, Input, PageHeader, TrackChip } from '../components/ui'
import ThemeSwitcher from '../components/ThemeSwitcher'
import { friendlyError } from '../lib/errors'
import { useDirectory } from '../lib/session'
import { supabase } from '../lib/supabase'

export default function Account() {
  const { me, tracksOf, reload } = useDirectory()
  const [name, setName] = useState(me.full_name)
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  async function saveName(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', me.id)
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: 'Name saved.' })
    if (!error) reload()
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setMsg({ tone: 'error', text: 'Use at least 8 characters.' })
    const { error } = await supabase.auth.updateUser({ password })
    setMsg(error ? { tone: 'error', text: friendlyError(error) } : { tone: 'success', text: 'Password changed.' })
    if (!error) setPassword('')
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Your account" subtitle={me.email ?? undefined} />
      {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}

      <Card className="mb-6 p-5">
        <div className="flex flex-wrap gap-2">
          <Badge tone="violet">{me.role}</Badge>
          <Badge>{me.team}</Badge>
          {tracksOf(me.id).map((t) => <TrackChip key={t.id} track={t} />)}
        </div>
        <p className="mt-2 text-xs text-slate-500">Role, team and tracks are set by a club admin.</p>
      </Card>

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-5">
        <div>
          <h2 className="font-semibold text-slate-900">Colour mode</h2>
          <p className="text-xs text-slate-500">Auto follows your device’s setting. Saved on this device.</p>
        </div>
        <ThemeSwitcher showLabels />
      </Card>

      <Card className="mb-6 p-5">
        <form onSubmit={saveName} className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <Field label="Display name" htmlFor="name">
              <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
          </div>
          <Button type="submit">Save name</Button>
        </form>
      </Card>

      <Card className="p-5">
        <form onSubmit={savePassword} className="flex flex-wrap items-end gap-3">
          <div className="min-w-48 flex-1">
            <Field label="New password" htmlFor="pw" hint="At least 8 characters.">
              <Input id="pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" variant="secondary">Change password</Button>
        </form>
      </Card>
    </div>
  )
}
