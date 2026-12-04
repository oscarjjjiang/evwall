import { Link, useSearchParams } from 'react-router'
import TaskCard from '../components/TaskCard'
import { Alert, Badge, ButtonLink, cx, EmptyState, Input, Loading, PageHeader, Select, StageBadge, TrackChip } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { dueLabel } from '../lib/dates'
import { useDirectory } from '../lib/session'
import { run, supabase } from '../lib/supabase'
import { compareTasks, groupByStage } from '../lib/tasks'
import { STAGES, TEAMS, type Stage, type Task } from '../lib/types'

export default function Board() {
  const { tracks, profiles, profileById, trackById, isAdmin, me, myTrackIds } = useDirectory()
  const [params, setParams] = useSearchParams()
  const { data: tasks, error, loading, reload } = useAsync(() => run(supabase.from('tasks').select('*')), [])

  // ----- Filters live in the URL so a filtered board can be bookmarked or shared.
  const trackFilter = params.get('track')?.split(',').filter(Boolean) ?? []
  const stage = (params.get('stage') ?? '') as Stage | ''
  const owner = params.get('owner') ?? ''
  const team = params.get('team') ?? ''
  const blockedOnly = params.get('blocked') === '1'
  const q = params.get('q') ?? ''
  const view = params.get('view') === 'list' ? 'list' : 'columns'

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const toggleTrack = (id: string) => {
    const next = trackFilter.includes(id) ? trackFilter.filter((x) => x !== id) : [...trackFilter, id]
    set('track', next.join(','))
  }
  const anyFilter = trackFilter.length || stage || owner || team || blockedOnly || q

  const filtered = (tasks ?? []).filter((t) => {
    if (trackFilter.length && !trackFilter.includes(t.track_id)) return false
    if (stage && t.stage !== stage) return false
    if (owner && t.owner_id !== owner && t.backup_id !== owner) return false
    if (team && profileById(t.owner_id)?.team !== team) return false
    if (blockedOnly && !t.is_blocked) return false
    if (q) {
      const hay = `${t.title} ${t.description} ${t.car_part ?? ''}`.toLowerCase()
      if (!hay.includes(q.toLowerCase())) return false
    }
    return true
  })
  const groups = groupByStage(filtered)
  const canCreate = isAdmin || (me.role === 'lead' && myTrackIds.size > 0)

  return (
    <>
      <PageHeader
        title="Board"
        subtitle="Every task across all tracks. Filter to find what matters to you."
        actions={canCreate && <ButtonLink to="/tasks/new">+ New task</ButtonLink>}
      />

      {/* Filters */}
      <div className="mb-5 space-y-3 rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by track">
          {tracks.map((t) => {
            const on = trackFilter.includes(t.id)
            return (
              <button
                key={t.id}
                onClick={() => toggleTrack(t.id)}
                aria-pressed={on}
                className={cx('rounded-full border px-3 py-1 text-sm font-medium', on ? 'text-white' : 'bg-white')}
                style={on ? { backgroundColor: t.color, borderColor: t.color } : { color: t.color, borderColor: t.color + '66' }}
              >
                {t.name}
              </button>
            )
          })}
          <label className="ml-auto flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={blockedOnly} onChange={(e) => set('blocked', e.target.checked ? '1' : '')} />
            Blocked only
          </label>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Input type="search" placeholder="Search tasks…" value={q} onChange={(e) => set('q', e.target.value)} aria-label="Search tasks" />
          <Select value={stage} onChange={(e) => set('stage', e.target.value)} aria-label="Stage">
            <option value="">All stages</option>
            {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
          <Select value={owner} onChange={(e) => set('owner', e.target.value)} aria-label="Person">
            <option value="">Anyone</option>
            <option value={me.id}>Me</option>
            {profiles.filter((p) => p.is_active && p.id !== me.id).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </Select>
          <Select value={team} onChange={(e) => set('team', e.target.value)} aria-label="Team">
            <option value="">All teams</option>
            {TEAMS.map((t) => <option key={t.id} value={t.id}>{t.label} team</option>)}
          </Select>
          <div className="flex gap-2">
            <div className="inline-flex flex-1 rounded-md border border-slate-300 p-0.5" role="group" aria-label="View">
              {(['columns', 'list'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => set('view', v === 'list' ? 'list' : '')}
                  aria-pressed={view === v}
                  className={cx('flex-1 rounded px-2 py-1 text-sm capitalize', view === v ? 'bg-slate-900 text-white' : 'text-slate-600')}
                >
                  {v}
                </button>
              ))}
            </div>
            {anyFilter ? (
              <button className="text-sm text-slate-500 underline" onClick={() => setParams(view === 'list' ? { view: 'list' } : {}, { replace: true })}>
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {loading && !tasks && <Loading />}

      {tasks && filtered.length === 0 && (
        <EmptyState title={tasks.length ? 'No tasks match these filters' : 'No tasks yet'}>
          {tasks.length
            ? 'Try clearing a filter or two.'
            : canCreate
              ? 'Create the first task with “New task”. Give it an owner, a due date and a clear “what done looks like”.'
              : 'Leads and admins create tasks. Ask your track lead what’s coming up.'}
        </EmptyState>
      )}

      {tasks && filtered.length > 0 && view === 'columns' && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STAGES.map((s) => (
            <section key={s.id} aria-labelledby={`b-${s.id}`} className="min-w-0 rounded-lg bg-slate-100/70 p-3">
              <h2 id={`b-${s.id}`} className="mb-2 text-sm font-semibold text-slate-800">
                {s.label} <span className="font-normal text-slate-500">({groups[s.id].length})</span>
              </h2>
              <div className="space-y-2">
                {groups[s.id].map((t) => <TaskCard key={t.id} task={t} onChanged={reload} />)}
                {groups[s.id].length === 0 && <p className="py-3 text-center text-xs text-slate-400">Nothing here</p>}
              </div>
            </section>
          ))}
        </div>
      )}

      {tasks && filtered.length > 0 && view === 'list' && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[42rem] text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2 font-medium">Task</th>
                <th className="px-3 py-2 font-medium">Track</th>
                <th className="px-3 py-2 font-medium">Stage</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[...filtered].sort(compareTasks).map((t: Task) => {
                const due = dueLabel(t.due_date, t.stage === 'done')
                return (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2">
                      <Link to={`/tasks/${t.id}`} className="font-medium text-slate-900 hover:underline">{t.title}</Link>
                      {t.is_blocked && <span className="ml-2"><Badge tone="red">Blocked</Badge></span>}
                    </td>
                    <td className="px-3 py-2"><TrackChip track={trackById(t.track_id)} size="sm" /></td>
                    <td className="px-3 py-2"><StageBadge stage={t.stage} /></td>
                    <td className="px-3 py-2 text-slate-700">{profileById(t.owner_id)?.full_name}</td>
                    <td className={cx('px-3 py-2 whitespace-nowrap', due.tone === 'overdue' ? 'text-red-700' : 'text-slate-600')}>{due.text}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
