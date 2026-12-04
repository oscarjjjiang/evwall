import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Alert, Badge, Button, Card, EmptyState, Field, Input, Loading, PageHeader, Section, Select, Textarea } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { formatDateTime } from '../lib/dates'
import { friendlyError } from '../lib/errors'
import { useDirectory } from '../lib/session'
import { STATUS_TONE, statusLabel, supportText } from '../lib/sponsors'
import { run, supabase } from '../lib/supabase'
import type { Course, CourseItem, Meeting } from '../lib/types'

/** Value for <input type="datetime-local"> in the viewer's own time zone. */
function toLocalInput(ts: string) {
  const d = new Date(ts)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

function MeetingForm({ meeting, onDone }: { meeting?: Meeting; onDone: () => void }) {
  const { me } = useDirectory()
  const [form, setForm] = useState({
    title: meeting?.title ?? 'Club meeting',
    starts_at: meeting ? toLocalInput(meeting.starts_at) : '',
    location: meeting?.location ?? '',
    agenda: meeting?.agenda ?? '',
  })
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    const row = { ...form, starts_at: new Date(form.starts_at).toISOString() }
    const res = meeting
      ? await supabase.from('meetings').update(row).eq('id', meeting.id)
      : await supabase.from('meetings').insert({ ...row, created_by: me.id })
    if (res.error) setError(friendlyError(res.error))
    else onDone()
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Title" htmlFor="m-title"><Input id="m-title" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
        <Field label="Date & time" htmlFor="m-when"><Input id="m-when" type="datetime-local" required value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} /></Field>
        <Field label="Location" htmlFor="m-where"><Input id="m-where" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder="e.g. Shop room 104" /></Field>
      </div>
      <Field label="Agenda" htmlFor="m-agenda"><Textarea id="m-agenda" rows={2} value={form.agenda} onChange={(e) => setForm({ ...form, agenda: e.target.value })} /></Field>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" size="sm">{meeting ? 'Save' : 'Add meeting'}</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  )
}

function CourseCard({ course, items, canEdit, onChanged }: { course: Course; items: CourseItem[]; canEdit: boolean; onChanged: () => void }) {
  const [adding, setAdding] = useState(false)
  const [item, setItem] = useState({ kind: 'material' as CourseItem['kind'], title: '', url: '', description: '' })
  const [error, setError] = useState<string | null>(null)

  async function addItem(e: FormEvent) {
    e.preventDefault()
    const url = item.url.trim()
    const { error } = await supabase.from('course_items').insert({
      course_id: course.id,
      kind: item.kind,
      title: item.title.trim(),
      url: url ? (/^https?:\/\//i.test(url) ? url : `https://${url}`) : null,
      description: item.description.trim(),
      position: items.length + 1,
    })
    if (error) return setError(friendlyError(error))
    setItem({ kind: 'material', title: '', url: '', description: '' })
    setAdding(false)
    onChanged()
  }

  async function doAction(fn: () => PromiseLike<{ error: unknown }>) {
    const { error } = await fn()
    if (error) setError(friendlyError(error))
    else onChanged()
  }

  const materials = items.filter((i) => i.kind === 'material')
  const challenges = items.filter((i) => i.kind === 'challenge')

  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Module {course.position}</p>
          <h3 className="text-lg font-semibold text-slate-900">{course.title}</h3>
        </div>
        {canEdit && (
          <button className="text-xs text-slate-400 hover:text-red-700" onClick={() => doAction(() => supabase.from('courses').delete().eq('id', course.id))}>
            Delete
          </button>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-600">{course.summary}</p>

      {materials.length > 0 && (
        <div className="mt-3">
          <h4 className="text-xs font-semibold text-slate-500">📚 Materials</h4>
          <ul className="mt-1 space-y-1 text-sm">
            {materials.map((m) => (
              <li key={m.id}>
                {m.url ? <a href={m.url} target="_blank" rel="noreferrer" className="font-medium text-slate-900 underline">{m.title}</a> : <span className="font-medium">{m.title}</span>}
                {m.description && <span className="text-slate-600"> · {m.description}</span>}
                {canEdit && <button className="ml-2 text-xs text-slate-400 hover:text-red-700" onClick={() => doAction(() => supabase.from('course_items').delete().eq('id', m.id))}>remove</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {challenges.length > 0 && (
        <div className="mt-3">
          <h4 className="text-xs font-semibold text-slate-500">🏁 Challenges</h4>
          <ul className="mt-1 space-y-2 text-sm">
            {challenges.map((c) => (
              <li key={c.id} className="rounded-md bg-amber-50 p-2">
                <span className="font-medium text-amber-950">{c.title}</span>
                {c.description && <p className="text-amber-900/80">{c.description}</p>}
                {c.url && <a href={c.url} target="_blank" rel="noreferrer" className="text-xs underline">Starter files</a>}
                {canEdit && <button className="ml-2 text-xs text-slate-400 hover:text-red-700" onClick={() => doAction(() => supabase.from('course_items').delete().eq('id', c.id))}>remove</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {items.length === 0 && <p className="mt-3 text-sm text-slate-400">No materials yet.</p>}

      {error && <div className="mt-2"><Alert>{error}</Alert></div>}
      {canEdit && (adding ? (
        <form onSubmit={addItem} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          <Select value={item.kind} onChange={(e) => setItem({ ...item, kind: e.target.value as CourseItem['kind'] })} aria-label="Item type">
            <option value="material">Material (link to learn from)</option>
            <option value="challenge">Challenge (something to build or solve)</option>
          </Select>
          <Input required placeholder="Title" value={item.title} onChange={(e) => setItem({ ...item, title: e.target.value })} aria-label="Item title" />
          <Input placeholder="Link (optional)" value={item.url} onChange={(e) => setItem({ ...item, url: e.target.value })} aria-label="Item link" />
          <Textarea rows={2} placeholder="Description (optional)" value={item.description} onChange={(e) => setItem({ ...item, description: e.target.value })} aria-label="Item description" />
          <div className="flex gap-2">
            <Button type="submit" size="sm">Add</Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <button className="mt-3 self-start text-sm text-slate-600 underline" onClick={() => setAdding(true)}>+ Add material or challenge</button>
      ))}
    </Card>
  )
}

export default function Hub() {
  const { isAdmin, me, tracks, myTrackIds } = useDirectory()
  const canMeet = isAdmin || me.role === 'lead'
  const canCourses = isAdmin || (me.role === 'lead' && tracks.some((t) => t.is_education && myTrackIds.has(t.id)))
  const educationTrack = tracks.find((t) => t.is_education)

  const { data, error, loading, reload } = useAsync(async () => {
    const since = new Date(Date.now() - 3 * 3_600_000).toISOString() // keep a meeting visible while it's happening
    const [meetings, past, sponsors, courses, items] = await Promise.all([
      run(supabase.from('meetings').select('*').gte('starts_at', since).order('starts_at').limit(6)),
      run(supabase.from('meetings').select('*').lt('starts_at', since).order('starts_at', { ascending: false }).limit(3)),
      run(supabase.from('sponsors').select('*').order('name')),
      run(supabase.from('courses').select('*').order('position')),
      run(supabase.from('course_items').select('*').order('position')),
    ])
    return { meetings, past, sponsors, courses, items }
  }, [])

  const [meetingForm, setMeetingForm] = useState<Meeting | 'new' | null>(null)
  const [newCourse, setNewCourse] = useState<{ title: string; summary: string } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)

  if (loading && !data) return <Loading />
  if (error) return <Alert>{error}</Alert>
  const d = data!

  async function deleteMeeting(id: string) {
    const { error } = await supabase.from('meetings').delete().eq('id', id)
    if (error) setMsg(friendlyError(error))
    else reload()
  }

  async function addCourse(e: FormEvent) {
    e.preventDefault()
    const position = Math.max(0, ...d.courses.map((c) => c.position)) + 1
    const { error } = await supabase.from('courses').insert({ title: newCourse!.title.trim(), summary: newCourse!.summary.trim(), position })
    if (error) return setMsg(friendlyError(error))
    setNewCourse(null)
    reload()
  }

  return (
    <>
      <PageHeader title="Hub" subtitle="Meetings, sponsors and courses, all in one place." />
      {msg && <div className="mb-4"><Alert>{msg}</Alert></div>}

      <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          <Section
            title="📅 Upcoming meetings"
            actions={canMeet && !meetingForm && <Button size="sm" variant="secondary" onClick={() => setMeetingForm('new')}>+ Add meeting</Button>}
          >
            {meetingForm === 'new' && <div className="mb-3"><MeetingForm onDone={() => { setMeetingForm(null); reload() }} /></div>}
            {d.meetings.length === 0 ? (
              <EmptyState title="No meetings scheduled">{canMeet ? 'Add the next one so everyone knows when to show up.' : 'Leads will post the next meeting here.'}</EmptyState>
            ) : (
              <ul className="space-y-3">
                {d.meetings.map((m) =>
                  meetingForm && meetingForm !== 'new' && meetingForm.id === m.id ? (
                    <li key={m.id}><MeetingForm meeting={m} onDone={() => { setMeetingForm(null); reload() }} /></li>
                  ) : (
                    <li key={m.id}>
                      <Card className="p-4">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-900">{m.title}</p>
                            <p className="text-sm text-slate-700">{formatDateTime(m.starts_at)}{m.location && ` · ${m.location}`}</p>
                          </div>
                          {canMeet && (
                            <div className="flex gap-2 text-xs">
                              <button className="text-slate-500 underline" onClick={() => setMeetingForm(m)}>Edit</button>
                              <button className="text-slate-400 hover:text-red-700" onClick={() => deleteMeeting(m.id)}>Delete</button>
                            </div>
                          )}
                        </div>
                        {m.agenda && <p className="mt-2 text-sm whitespace-pre-wrap text-slate-600">{m.agenda}</p>}
                      </Card>
                    </li>
                  ),
                )}
              </ul>
            )}
            {d.past.length > 0 && (
              <details className="mt-3 text-sm text-slate-600">
                <summary className="cursor-pointer">Recent past meetings</summary>
                <ul className="mt-2 space-y-1 pl-4">
                  {d.past.map((m) => <li key={m.id}>{formatDateTime(m.starts_at)} · {m.title}</li>)}
                </ul>
              </details>
            )}
          </Section>

          <Section
            title={`🎓 ${educationTrack ? `${educationTrack.name}: courses` : 'Courses'}`}
            actions={canCourses && !newCourse && <Button size="sm" variant="secondary" onClick={() => setNewCourse({ title: '', summary: '' })}>+ Add module</Button>}
          >
            <p className="-mt-2 mb-4 text-sm text-slate-600">Work through the modules in order. Each has materials to learn from and a challenge to prove it.</p>
            {newCourse && (
              <form onSubmit={addCourse} className="mb-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                <Input required placeholder="Module title, e.g. “CAD”" value={newCourse.title} onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })} aria-label="Module title" />
                <Input placeholder="One-line summary" value={newCourse.summary} onChange={(e) => setNewCourse({ ...newCourse, summary: e.target.value })} aria-label="Module summary" />
                <div className="flex gap-2">
                  <Button type="submit" size="sm">Add module</Button>
                  <Button size="sm" variant="ghost" onClick={() => setNewCourse(null)}>Cancel</Button>
                </div>
              </form>
            )}
            {d.courses.length === 0 ? (
              <EmptyState title="No courses yet">{canCourses ? 'Add your first module, e.g. CAD basics.' : 'Course modules for new members will appear here.'}</EmptyState>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {d.courses.map((c) => (
                  <CourseCard key={c.id} course={c} items={d.items.filter((i) => i.course_id === c.id)} canEdit={canCourses} onChanged={reload} />
                ))}
              </div>
            )}
          </Section>
        </div>

        <aside>
          <Section title="🤝 Sponsors" actions={<Link to="/sponsors" className="text-sm text-slate-600 underline">All sponsors →</Link>}>
            {d.sponsors.length === 0 ? (
              <EmptyState title="No sponsors yet" />
            ) : (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm">
                {d.sponsors.map((s) => (
                  <li key={s.id} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Link to={`/sponsors/${s.id}`} className="font-medium text-slate-900 hover:underline">{s.name}</Link>
                      <Badge tone={STATUS_TONE[s.status]}>{statusLabel(s.status)}</Badge>
                    </div>
                    <p className="text-xs text-slate-500">{supportText(s)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </aside>
      </div>
    </>
  )
}
