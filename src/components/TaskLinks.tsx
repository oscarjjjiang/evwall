import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAsync } from '../hooks/useAsync'
import { friendlyError } from '../lib/errors'
import { useDirectory } from '../lib/session'
import { run, supabase } from '../lib/supabase'
import type { Task } from '../lib/types'
import { Alert, Button, Input, Select, StageBadge, TrackChip } from './ui'

/**
 * "Linked tasks" section of the task page. Links connect work across tracks,
 * e.g. a sponsor logo: Outreach gets the files -> Build applies decals -> Media posts a thank-you.
 */
export default function TaskLinks({ task }: { task: Task }) {
  const { trackById, profileById, canEditTask, me } = useDirectory()
  const { data, error, reload } = useAsync(async () => {
    const links = await run(
      supabase.from('task_links').select('*').or(`task_a.eq.${task.id},task_b.eq.${task.id}`).order('created_at'),
    )
    // All tasks (small club-sized list) power both the linked list and the picker.
    const all = await run(supabase.from('tasks').select('*').order('title'))
    return { links, all }
  }, [task.id])

  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')
  const [target, setTarget] = useState('')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const byId = useMemo(() => new Map((data?.all ?? []).map((t) => [t.id, t])), [data])
  const linked = (data?.links ?? [])
    .map((l) => ({ link: l, other: byId.get(l.task_a === task.id ? l.task_b : l.task_a) }))
    .filter((x): x is { link: (typeof x)['link']; other: Task } => !!x.other)
  const linkedIds = new Set(linked.map((x) => x.other.id))
  const candidates = (data?.all ?? []).filter(
    (t) => t.id !== task.id && !linkedIds.has(t.id) && (!search || t.title.toLowerCase().includes(search.toLowerCase())),
  )
  // Anyone who can edit this task may link it to any other task.
  const canLink = canEditTask(task)

  async function add(e: FormEvent) {
    e.preventDefault()
    if (!target) return
    setBusy(true)
    setMsg(null)
    const { error } = await supabase.from('task_links').insert({ task_a: task.id, task_b: target, note: note.trim(), created_by: me.id })
    setBusy(false)
    if (error) return setMsg(friendlyError(error))
    setTarget('')
    setNote('')
    setSearch('')
    setAdding(false)
    reload()
  }

  async function remove(linkId: string) {
    const { error } = await supabase.from('task_links').delete().eq('id', linkId)
    if (error) setMsg(friendlyError(error))
    else reload()
  }

  return (
    <section aria-labelledby="links-h">
      <div className="mb-1 flex items-center justify-between">
        <h2 id="links-h" className="text-sm font-semibold text-slate-900">
          Linked tasks <span className="font-normal text-slate-500">({linked.length})</span>
        </h2>
        {canLink && !adding && (
          <Button size="sm" variant="secondary" onClick={() => setAdding(true)}>+ Link a task</Button>
        )}
      </div>
      <p className="mb-3 text-xs text-slate-500">Work in other tracks that this task depends on, or that depends on it.</p>
      {error && <Alert>{error}</Alert>}
      {msg && <div className="mb-2"><Alert>{msg}</Alert></div>}

      {linked.length > 0 ? (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {linked.map(({ link, other }) => {
            const otherTrack = other.track_id !== task.track_id
            return (
              <li key={link.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
                <TrackChip track={trackById(other.track_id)} size="sm" />
                <Link to={`/tasks/${other.id}`} className="min-w-0 flex-1 font-medium text-slate-900 hover:underline">
                  {other.title}
                </Link>
                <StageBadge stage={other.stage} />
                {other.is_blocked && <span className="text-xs text-red-700">⛔ blocked</span>}
                <span className="text-xs text-slate-500">{profileById(other.owner_id)?.full_name}</span>
                {(canLink || canEditTask(other)) && (
                  <button onClick={() => remove(link.id)} className="text-xs text-slate-400 hover:text-red-700" aria-label={`Unlink ${other.title}`}>
                    Unlink
                  </button>
                )}
                {(link.note || !otherTrack) && (
                  <p className="w-full text-xs text-slate-500">
                    {link.note}
                    {!otherTrack && <span className="ml-1 italic">(same track)</span>}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      ) : (
        !adding && <p className="text-sm text-slate-500">No linked tasks.</p>
      )}

      {adding && (
        <form onSubmit={add} className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <Input placeholder="Search tasks to link…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search tasks to link" />
          <Select value={target} onChange={(e) => setTarget(e.target.value)} required aria-label="Task to link" size={Math.min(6, Math.max(2, candidates.length))}>
            {candidates.map((t) => (
              <option key={t.id} value={t.id}>
                {trackById(t.track_id)?.name} · {t.title}
              </option>
            ))}
          </Select>
          <Input placeholder="Why are they linked? (optional), e.g. “Logo files are needed for decals”" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} aria-label="Link note" />
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={busy || !target}>Link</Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
          </div>
        </form>
      )}
    </section>
  )
}
