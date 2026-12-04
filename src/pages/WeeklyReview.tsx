import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Alert, Button, cx, Loading, PageHeader, StageBadge, TrackChip } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { dueLabel, formatDate, todayISO } from '../lib/dates'
import { reviewBuckets } from '../lib/review'
import { useDirectory } from '../lib/session'
import { run, supabase } from '../lib/supabase'
import type { Task } from '../lib/types'

function Group({ title, hint, tone, tasks, empty, children }: {
  title: string
  hint: string
  tone: 'red' | 'amber' | 'sky' | 'green'
  tasks: Task[]
  empty: string
  children?: (t: Task) => ReactNode
}) {
  const { trackById, profileById } = useDirectory()
  const bar = { red: 'border-red-500', amber: 'border-amber-500', sky: 'border-sky-500', green: 'border-green-500' }[tone]
  return (
    <section className="mb-8" aria-labelledby={`g-${tone}`}>
      <div className={cx('mb-3 border-l-4 pl-3', bar)}>
        <h2 id={`g-${tone}`} className="text-lg font-semibold text-slate-900">
          {title} <span className="font-normal text-slate-500">({tasks.length})</span>
        </h2>
        <p className="text-sm text-slate-600">{hint}</p>
      </div>
      {tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm">
          {tasks.map((t) => {
            const due = dueLabel(t.due_date, t.stage === 'done')
            return (
              <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
                <TrackChip track={trackById(t.track_id)} size="sm" />
                <Link to={`/tasks/${t.id}`} className="min-w-0 flex-1 font-medium text-slate-900 hover:underline">{t.title}</Link>
                <StageBadge stage={t.stage} />
                <span className="text-slate-600">{profileById(t.owner_id)?.full_name}</span>
                <span className={cx('text-xs', due.tone === 'overdue' ? 'font-medium text-red-700' : 'text-slate-500')}>{due.text}</span>
                {children?.(t)}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

export default function WeeklyReview() {
  const { club, trackById, profileById } = useDirectory()
  const today = todayISO()
  const { data, error, loading } = useAsync(async () => {
    const [tasks, doneEvents] = await Promise.all([
      run(supabase.from('tasks').select('*')),
      // Tasks moved to Done in the last 7 days, to celebrate at the meeting.
      run(
        supabase
          .from('task_events')
          .select('task_id, created_at')
          .eq('kind', 'stage_changed')
          .eq('to_stage', 'done')
          .gte('created_at', new Date(Date.now() - 7 * 86_400_000).toISOString()),
      ),
    ])
    return { tasks, doneEvents }
  }, [])
  const [copied, setCopied] = useState(false)

  if (loading && !data) return <Loading />
  if (error) return <Alert>{error}</Alert>

  const b = reviewBuckets(data!.tasks, today, club.week_starts_on)
  const doneIds = new Set(data!.doneEvents.map((e) => e.task_id))
  const finished = data!.tasks.filter((t) => t.stage === 'done' && doneIds.has(t.id))

  async function copyAgenda() {
    const line = (t: Task) =>
      `- [${trackById(t.track_id)?.name}] ${t.title} (${profileById(t.owner_id)?.full_name ?? '?'}${t.due_date ? `, due ${formatDate(t.due_date)}` : ''})${t.is_blocked ? ` BLOCKED: ${t.blocked_reason}` : ''}`
    const text = [
      `${club.club_name}: weekly review, ${formatDate(b.week.start)} – ${formatDate(b.week.end)}`,
      '',
      `BLOCKED (${b.blocked.length})`,
      ...b.blocked.map(line),
      '',
      `OVERDUE (${b.overdue.length})`,
      ...b.overdue.map(line),
      '',
      `DUE THIS WEEK (${b.dueThisWeek.length})`,
      ...b.dueThisWeek.map(line),
      '',
      `FINISHED IN THE LAST 7 DAYS (${finished.length})`,
      ...finished.map(line),
    ].join('\n')
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const allClear = !b.blocked.length && !b.overdue.length && !b.dueThisWeek.length

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Weekly review"
        subtitle={`Week of ${formatDate(b.week.start)} – ${formatDate(b.week.end)}. Go through this at the start of every meeting, top to bottom.`}
        actions={<Button variant="secondary" onClick={copyAgenda}>{copied ? 'Copied ✓' : '📋 Copy as meeting agenda'}</Button>}
      />

      {allClear && (
        <div className="mb-8">
          <Alert tone="success">Nothing blocked, overdue or due this week. Nice work! Check the Board for what’s coming next.</Alert>
        </div>
      )}

      <Group
        title="⛔ Blocked"
        hint="Unblock these first. Who can help? What’s the next step?"
        tone="red"
        tasks={b.blocked}
        empty="Nothing is blocked. If you’re stuck on something, mark it blocked on the task page so it shows up here."
      >
        {(t) => <p className="w-full text-xs text-red-700">⛔ {t.blocked_reason}</p>}
      </Group>
      <Group title="⏰ Overdue" hint="Past their due date. Finish, re-plan, or ask for help." tone="amber" tasks={b.overdue} empty="Nothing overdue." />
      <Group title="📅 Due this week" hint="Make sure each owner has what they need." tone="sky" tasks={b.dueThisWeek} empty="Nothing else due this week." />
      <Group title="🎉 Finished in the last 7 days" hint="Say thanks!" tone="green" tasks={finished} empty="Nothing finished this week yet." />
    </div>
  )
}
