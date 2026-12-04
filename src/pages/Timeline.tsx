import Gantt from 'frappe-gantt'
import 'frappe-gantt.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Alert, cx, EmptyState, Loading, PageHeader, StageBadge, TrackChip } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { addDays, formatDate, todayISO } from '../lib/dates'
import { escapeHtml } from '../lib/escape'
import { useDirectory } from '../lib/session'
import { run, supabase } from '../lib/supabase'
import { toGanttTasks } from '../lib/timeline'
import { stageLabel } from '../lib/types'

type Mode = 'Day' | 'Week' | 'Month'

export default function Timeline() {
  const { tracks, trackById, profileById, me } = useDirectory()
  const navigate = useNavigate()
  const { data, error, loading } = useAsync(async () => {
    const [tasks, links] = await Promise.all([
      run(supabase.from('tasks').select('*')),
      run(supabase.from('task_links').select('*')),
    ])
    return { tasks, links }
  }, [])

  const [mode, setMode] = useState<Mode>('Week')
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [hideDone, setHideDone] = useState(false)
  const [onlyMine, setOnlyMine] = useState(false)
  const [showLinks, setShowLinks] = useState(true)
  const container = useRef<HTMLDivElement>(null)
  const chart = useRef<Gantt | null>(null)

  const visible = useMemo(
    () =>
      (data?.tasks ?? []).filter(
        (t) => !hidden.has(t.track_id) && !(hideDone && t.stage === 'done') && !(onlyMine && t.owner_id !== me.id),
      ),
    [data, hidden, hideDone, onlyMine, me.id],
  )
  const { bars, undated } = useMemo(
    () => toGanttTasks(visible, tracks, showLinks ? data?.links : []),
    [visible, tracks, data, showLinks],
  )
  const byId = useMemo(() => new Map(visible.map((t) => [t.id, t])), [visible])

  // (Re)build the chart whenever the bars change. The library owns the DOM inside `container`.
  useEffect(() => {
    const el = container.current
    if (!el || bars.length === 0) return
    el.innerHTML = ''
    chart.current = new Gantt(el, bars, {
      view_mode: mode,
      readonly: true, // dates are edited on the task form, so nobody drags bars by accident
      popup_on: 'click',
      today_button: true,
      bar_height: 26,
      padding: 16,
      infinite_padding: false,
      // Open a little before today so recently started work is visible too.
      scroll_to: addDays(todayISO(), mode === 'Month' ? -45 : mode === 'Week' ? -14 : -4),
      popup: (ctx) => {
        const t = byId.get(ctx.task.id)
        if (!t) return
        const track = trackById(t.track_id)
        ctx.set_title(escapeHtml(t.title))
        ctx.set_subtitle(`${escapeHtml(track?.name ?? '')} · ${escapeHtml(stageLabel(t.stage))}`)
        ctx.set_details(
          [
            `Owner: ${escapeHtml(profileById(t.owner_id)?.full_name ?? '—')}`,
            `${formatDate(t.start_date)} → ${formatDate(t.due_date)}`,
            t.is_blocked ? `⛔ ${escapeHtml(t.blocked_reason ?? 'Blocked')}` : '',
            `<a href="/tasks/${t.id}" data-task-link="${t.id}" style="text-decoration:underline">Open task →</a>`,
          ]
            .filter(Boolean)
            .join('<br/>'),
        )
      },
      on_double_click: (task) => navigate(`/tasks/${task.id}`),
    })
    return () => {
      el.innerHTML = ''
      chart.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bars])

  useEffect(() => {
    chart.current?.change_view_mode(mode, true)
  }, [mode])

  // Popup links: navigate inside the app instead of reloading the page.
  function onClick(e: React.MouseEvent) {
    const a = (e.target as HTMLElement).closest('a[data-task-link]')
    if (a) {
      e.preventDefault()
      navigate(`/tasks/${a.getAttribute('data-task-link')}`)
    }
  }

  const toggleTrack = (id: string) =>
    setHidden((h) => {
      const n = new Set(h)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <>
      <PageHeader title="Timeline" subtitle="Every track’s tasks on one shared timeline. Click a bar for details, double-click to open it." />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {tracks.map((t) => {
          const on = !hidden.has(t.id)
          return (
            <button
              key={t.id}
              onClick={() => toggleTrack(t.id)}
              aria-pressed={on}
              className={cx('rounded-full border px-3 py-1 text-sm font-medium', on ? 'text-[#fff]' : 'bg-white line-through opacity-60')}
              style={on ? { backgroundColor: t.color, borderColor: t.color } : { color: t.color, borderColor: t.color + '66' }}
            >
              {t.name}
            </button>
          )
        })}
        <div className="ml-auto flex flex-wrap items-center gap-3 text-sm text-slate-700">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} /> Only mine</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} /> Hide done</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={showLinks} onChange={(e) => setShowLinks(e.target.checked)} /> Show links</label>
          <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5" role="group" aria-label="Zoom">
            {(['Day', 'Week', 'Month'] as Mode[]).map((m) => (
              <button key={m} onClick={() => setMode(m)} aria-pressed={mode === m} className={cx('rounded px-2.5 py-1', mode === m ? 'bg-slate-900 text-white' : 'text-slate-600')}>
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}
      {loading && !data && <Loading />}
      {data && bars.length === 0 && (
        <EmptyState title="Nothing to show on the timeline">
          {data.tasks.length === 0
            ? 'Once tasks have start or due dates, they’ll appear here as bars.'
            : 'No tasks match these filters, or none of them have dates yet.'}
        </EmptyState>
      )}

      {/* The chart scrolls sideways on its own, so the page never does. */}
      <div className="evwall-gantt overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm" onClick={onClick} hidden={bars.length === 0}>
        <div ref={container} />
      </div>

      <p className="mt-2 text-xs text-slate-500">
        Solid part of a bar = how far along its stage is (In progress 40%, In review 80%, Done 100%). ⛔ = blocked. Arrows = linked tasks.
      </p>

      {undated.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-sm font-semibold text-slate-900">Not on the timeline: no dates ({undated.length})</h2>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {undated.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                <TrackChip track={trackById(t.track_id)} size="sm" />
                <Link to={`/tasks/${t.id}`} className="flex-1 font-medium hover:underline">{t.title}</Link>
                <StageBadge stage={t.stage} />
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-slate-500">A lead can add a start or due date on the task’s Edit page.</p>
        </section>
      )}
    </>
  )
}
