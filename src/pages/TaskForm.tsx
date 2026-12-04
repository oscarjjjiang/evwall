import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert, Button, Card, EmptyState, Field, Input, Loading, PageHeader, Select, Textarea } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { friendlyError } from '../lib/errors'
import { useDirectory } from '../lib/session'
import { run, supabase } from '../lib/supabase'
import { STAGES, type Stage, type Task } from '../lib/types'

type FormState = {
  title: string
  description: string
  definition_of_done: string
  track_id: string
  owner_id: string
  backup_id: string
  start_date: string
  due_date: string
  stage: Stage
  car_part: string
  sponsor_id: string
  proof_required: boolean
}

/** Create a task (/tasks/new) or edit one (/tasks/:id/edit). Leads and admins only. */
export default function TaskForm() {
  const { id } = useParams()
  const editing = !!id
  const navigate = useNavigate()
  const { tracks, profiles, canManageTrack, me, trackById } = useDirectory()
  const manageableTracks = tracks.filter((t) => canManageTrack(t.id))

  const { data, error: loadError, loading } = useAsync(async () => {
    const [taskRes, sponsors] = await Promise.all([
      editing ? supabase.from('tasks').select('*').eq('id', id!).maybeSingle() : Promise.resolve({ data: null, error: null }),
      run(supabase.from('sponsors').select('id, name').order('name')),
    ])
    if (taskRes.error) throw taskRes.error
    const task: Task | null = taskRes.data
    return { task, sponsors }
  }, [id])

  const [form, setForm] = useState<FormState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!data) return
    const t = data.task
    setForm({
      title: t?.title ?? '',
      description: t?.description ?? '',
      definition_of_done: t?.definition_of_done ?? '',
      track_id: t?.track_id ?? manageableTracks[0]?.id ?? '',
      owner_id: t?.owner_id ?? me.id,
      backup_id: t?.backup_id ?? '',
      start_date: t?.start_date ?? '',
      due_date: t?.due_date ?? '',
      stage: t?.stage ?? 'not_started',
      car_part: t?.car_part ?? '',
      sponsor_id: t?.sponsor_id ?? '',
      proof_required: t?.proof_required ?? false,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  if (loading || !form) return loadError ? <Alert>{loadError}</Alert> : <Loading />
  if (editing && !data?.task) return <EmptyState title="Task not found" />
  if (manageableTracks.length === 0 || (editing && !canManageTrack(data!.task!.track_id)))
    return (
      <EmptyState title="Only leads and admins can create or edit tasks">
        If you think you should be able to, ask an admin to make you a lead of your track.
      </EmptyState>
    )

  const track = trackById(form.track_id)
  const people = profiles.filter((p) => p.is_active)
  const up = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm({ ...form, [k]: v })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (form!.backup_id && form!.backup_id === form!.owner_id) return setError('The backup must be a different person from the owner.')
    if (form!.start_date && form!.due_date && form!.due_date < form!.start_date) return setError('The due date is before the start date.')
    setBusy(true)
    const row = {
      title: form!.title.trim(),
      description: form!.description.trim(),
      definition_of_done: form!.definition_of_done.trim(),
      track_id: form!.track_id,
      owner_id: form!.owner_id,
      backup_id: form!.backup_id || null,
      start_date: form!.start_date || null,
      due_date: form!.due_date || null,
      stage: form!.stage,
      car_part: track?.has_parts ? form!.car_part.trim() || null : null,
      sponsor_id: form!.sponsor_id || null,
      proof_required: form!.proof_required,
    }
    const res = editing
      ? await supabase.from('tasks').update(row).eq('id', id!).select('id').single()
      : await supabase.from('tasks').insert({ ...row, created_by: me.id }).select('id').single()
    setBusy(false)
    if (res.error) setError(friendlyError(res.error))
    else navigate(`/tasks/${res.data.id}`, { replace: editing })
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={editing ? 'Edit task' : 'New task'} subtitle="A good task has one owner, a due date, and a clear “what done looks like”." />
      <form onSubmit={submit}>
        <Card className="space-y-5 p-5">
          <Field label="Title" htmlFor="title" hint="Start with a verb: “Wire battery harness”, “Email sponsor update”.">
            <Input id="title" required maxLength={120} value={form.title} onChange={(e) => up('title', e.target.value)} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Track" htmlFor="track">
              <Select id="track" value={form.track_id} onChange={(e) => up('track_id', e.target.value)}>
                {manageableTracks.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </Select>
            </Field>
            <Field label="Stage" htmlFor="stage">
              <Select id="stage" value={form.stage} onChange={(e) => up('stage', e.target.value as Stage)}>
                {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </Select>
            </Field>
            <Field label="Owner" htmlFor="owner" hint="The one person responsible.">
              <Select id="owner" value={form.owner_id} onChange={(e) => up('owner_id', e.target.value)}>
                {people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </Select>
            </Field>
            <Field label="Backup" htmlFor="backup" hint="Someone who can step in.">
              <Select id="backup" value={form.backup_id} onChange={(e) => up('backup_id', e.target.value)}>
                <option value="">No backup</option>
                {people.filter((p) => p.id !== form.owner_id).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
              </Select>
            </Field>
            <Field label="Start date" htmlFor="start">
              <Input id="start" type="date" value={form.start_date} onChange={(e) => up('start_date', e.target.value)} />
            </Field>
            <Field label="Due date" htmlFor="due">
              <Input id="due" type="date" value={form.due_date} onChange={(e) => up('due_date', e.target.value)} />
            </Field>
            {track?.has_parts && (
              <Field label="Part / subsystem" htmlFor="part" hint="e.g. Brakes, Drivetrain, Electrical.">
                <Input id="part" maxLength={60} value={form.car_part} onChange={(e) => up('car_part', e.target.value)} />
              </Field>
            )}
            <Field label="Sponsor" htmlFor="sponsor" hint="Link work that a sponsor’s support made possible.">
              <Select id="sponsor" value={form.sponsor_id} onChange={(e) => up('sponsor_id', e.target.value)}>
                <option value="">None</option>
                {data!.sponsors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </Field>
          </div>

          <Field label="What “done” looks like" htmlFor="dod" hint="Be specific. A new member should be able to tell when it’s finished.">
            <Textarea id="dod" rows={3} value={form.definition_of_done} onChange={(e) => up('definition_of_done', e.target.value)} placeholder="e.g. Harness installed, continuity tested, photo of finished wiring uploaded." />
          </Field>
          <Field label="Details" htmlFor="desc" hint="Background, links, tips.">
            <Textarea id="desc" rows={4} value={form.description} onChange={(e) => up('description', e.target.value)} />
          </Field>

          <label className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
            <input type="checkbox" className="mt-0.5" checked={form.proof_required} onChange={(e) => up('proof_required', e.target.checked)} />
            <span>
              <b>Require proof before Done</b>
              <span className="block text-xs text-slate-600">
                The task can’t be marked Done until someone adds a photo, file or link. Use it for safety checks, sponsor deliverables and anything you’ll need to show later.
              </span>
            </span>
          </label>

          {error && <Alert>{error}</Alert>}
          <div className="flex gap-2">
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Create task'}</Button>
            <Link to={editing ? `/tasks/${id}` : '/board'} className="rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">Cancel</Link>
          </div>
        </Card>
      </form>
    </div>
  )
}
