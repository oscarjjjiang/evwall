import { useState, type FormEvent } from 'react'
import { Alert, Button, Card, Field, Input, PageHeader, Section, Select } from '../../components/ui'
import { friendlyError } from '../../lib/errors'
import { useDirectory } from '../../lib/session'
import { supabase } from '../../lib/supabase'
import type { Track } from '../../lib/types'

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `track-${Date.now()}`

function TrackRow({ track, first, last, onMove, onChanged }: {
  track: Track
  first: boolean
  last: boolean
  onMove: (dir: -1 | 1) => void
  onChanged: (msg?: string) => void
}) {
  const [form, setForm] = useState({
    name: track.name,
    color: track.color,
    description: track.description,
    has_parts: track.has_parts,
    is_education: track.is_education,
  })
  const [confirm, setConfirm] = useState(false)
  const dirty =
    form.name !== track.name || form.color !== track.color || form.description !== track.description ||
    form.has_parts !== track.has_parts || form.is_education !== track.is_education

  async function save() {
    const { error } = await supabase.from('tracks').update({ ...form, name: form.name.trim() }).eq('id', track.id)
    onChanged(error ? friendlyError(error) : undefined)
  }
  async function remove() {
    const { error } = await supabase.from('tracks').delete().eq('id', track.id)
    onChanged(error ? `Can’t delete ${track.name}: ${friendlyError(error)} Move or delete its tasks first.` : undefined)
  }

  return (
    <Card className="p-4">
      <div className="grid gap-3 sm:grid-cols-[auto_1fr_2fr]">
        <Field label="Colour" htmlFor={`c-${track.id}`}>
          <input id={`c-${track.id}`} type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-9 w-14 cursor-pointer rounded border border-slate-300" />
        </Field>
        <Field label="Name" htmlFor={`n-${track.id}`}>
          <Input id={`n-${track.id}`} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="Description" htmlFor={`d-${track.id}`}>
          <Input id={`d-${track.id}`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.has_parts} onChange={(e) => setForm({ ...form, has_parts: e.target.checked })} />
          Tasks can name a part / subsystem
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.is_education} onChange={(e) => setForm({ ...form, is_education: e.target.checked })} />
          Leads of this track manage courses
        </label>
        <div className="ml-auto flex gap-1">
          <Button size="sm" variant="ghost" disabled={first} onClick={() => onMove(-1)} aria-label={`Move ${track.name} up`}>↑</Button>
          <Button size="sm" variant="ghost" disabled={last} onClick={() => onMove(1)} aria-label={`Move ${track.name} down`}>↓</Button>
          {dirty && <Button size="sm" onClick={save}>Save</Button>}
          {confirm ? (
            <>
              <Button size="sm" variant="danger" onClick={remove}>Delete track</Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(false)}>Keep</Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>Delete</Button>
          )}
        </div>
      </div>
    </Card>
  )
}

export default function ClubSettings() {
  const { club, tracks, reload } = useDirectory()
  const [form, setForm] = useState({ club_name: club.club_name, tagline: club.tagline, week_starts_on: club.week_starts_on })
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [newTrack, setNewTrack] = useState({ name: '', color: '#0ea5e9' })

  const done = async (error?: string, success = 'Saved.') => {
    setMsg(error ? { tone: 'error', text: error } : { tone: 'success', text: success })
    await reload()
  }

  async function saveClub(e: FormEvent) {
    e.preventDefault()
    const { error } = await supabase.from('club_settings').update({ ...form, club_name: form.club_name.trim(), tagline: form.tagline.trim() }).eq('id', true)
    done(error ? friendlyError(error) : undefined)
  }

  async function addTrack(e: FormEvent) {
    e.preventDefault()
    const position = Math.max(0, ...tracks.map((t) => t.position)) + 1
    const { error } = await supabase.from('tracks').insert({ name: newTrack.name.trim(), slug: slugify(newTrack.name), color: newTrack.color, position })
    if (!error) setNewTrack({ name: '', color: '#0ea5e9' })
    done(error ? friendlyError(error) : undefined, 'Track added.')
  }

  async function move(index: number, dir: -1 | 1) {
    const a = tracks[index]
    const b = tracks[index + dir]
    // Swap positions (two small updates; fine for a handful of tracks).
    const r1 = await supabase.from('tracks').update({ position: b.position }).eq('id', a.id)
    const r2 = await supabase.from('tracks').update({ position: a.position }).eq('id', b.id)
    done(r1.error || r2.error ? friendlyError(r1.error ?? r2.error) : undefined, 'Order updated.')
  }

  return (
    <div className="max-w-4xl">
      <PageHeader title="Club settings" subtitle="Make EVWall fit your club: name, tracks and colours." />
      {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}

      <Section title="Club">
        <Card className="p-5">
          <form onSubmit={saveClub} className="grid gap-4 sm:grid-cols-2">
            <Field label="Club name" htmlFor="club-name" hint="Shown in the header and on the login page.">
              <Input id="club-name" required value={form.club_name} onChange={(e) => setForm({ ...form, club_name: e.target.value })} />
            </Field>
            <Field label="Tagline" htmlFor="club-tag">
              <Input id="club-tag" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="e.g. We design, build and race an electric car." />
            </Field>
            <Field label="Week starts on" htmlFor="club-week" hint="Used by the Weekly Review’s “due this week”.">
              <Select id="club-week" value={form.week_starts_on} onChange={(e) => setForm({ ...form, week_starts_on: Number(e.target.value) })}>
                {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
              </Select>
            </Field>
            <div className="flex items-end"><Button type="submit">Save club details</Button></div>
          </form>
        </Card>
      </Section>

      <Section title="Tracks">
        <p className="-mt-2 mb-4 text-sm text-slate-600">
          Every task belongs to one track. Rename these to fit your club (e.g. Mechanical, Software, Business), change colours, or add more.
        </p>
        <div className="space-y-3">
          {tracks.map((t, i) => (
            <TrackRow key={`${t.id}-${t.updated_at}`} track={t} first={i === 0} last={i === tracks.length - 1} onMove={(dir) => move(i, dir)} onChanged={(err) => done(err)} />
          ))}
        </div>
        <Card className="mt-4 p-4">
          <form onSubmit={addTrack} className="flex flex-wrap items-end gap-3">
            <Field label="New track" htmlFor="nt-name">
              <Input id="nt-name" required value={newTrack.name} onChange={(e) => setNewTrack({ ...newTrack, name: e.target.value })} placeholder="e.g. Software" />
            </Field>
            <Field label="Colour" htmlFor="nt-color">
              <input id="nt-color" type="color" value={newTrack.color} onChange={(e) => setNewTrack({ ...newTrack, color: e.target.value })} className="h-9 w-14 cursor-pointer rounded border border-slate-300" />
            </Field>
            <Button type="submit" variant="secondary">Add track</Button>
          </form>
        </Card>
      </Section>
    </div>
  )
}
