import { Link } from 'react-router'
import TaskCard from '../components/TaskCard'
import { Alert, ButtonLink, Card, EmptyState, Loading, PageHeader, TrackChip } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { daysBetween, todayISO } from '../lib/dates'
import { useDirectory } from '../lib/session'
import { run, supabase } from '../lib/supabase'
import { groupByStage } from '../lib/tasks'
import { STAGES } from '../lib/types'

export default function MyTasks() {
  const dir = useDirectory()
  const { me, tracksOf, leadsOf, club } = dir
  const { data: tasks, error, loading, reload } = useAsync(
    () =>
      run(
        supabase
          .from('tasks')
          .select('*')
          .or(`owner_id.eq.${me.id},backup_id.eq.${me.id}`),
      ),
    [me.id],
  )

  const myTracks = tracksOf(me.id)
  const firstName = (me.full_name || '').split(' ')[0] || 'there'
  const groups = groupByStage(tasks ?? [])
  const open = (tasks ?? []).filter((t) => t.stage !== 'done')
  const overdue = open.filter((t) => t.due_date && daysBetween(todayISO(), t.due_date) < 0)
  const blocked = open.filter((t) => t.is_blocked)
  // Done tasks: only show the five most recently updated to keep the page short.
  const recentDone = [...groups.done].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)).slice(0, 5)

  return (
    <>
      <PageHeader
        title={`Hi ${firstName} 👋`}
        subtitle={
          tasks && open.length > 0
            ? `You have ${open.length} open task${open.length === 1 ? '' : 's'}${
                overdue.length ? `, ${overdue.length} overdue` : ''
              }${blocked.length ? `, ${blocked.length} blocked` : ''}.`
            : `Welcome to ${club.club_name}.`
        }
        actions={<ButtonLink to="/board" variant="secondary">See the whole board</ButtonLink>}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
        <div className="min-w-0">
          {error && <Alert>{error}</Alert>}
          {loading && !tasks && <Loading />}

          {tasks && tasks.length === 0 && (
            <EmptyState title="You don’t have any tasks yet">
              <ol className="mt-2 space-y-1 text-left">
                <li>
                  1. Open the <Link to="/board" className="underline">Board</Link> and look at your tracks’ tasks to see what the club is working on.
                </li>
                <li>2. Ask a lead (listed on the right) to assign you a task, or to be the backup on one.</li>
                <li>3. Once you own a task it shows up here. Move it along as you work, and add proof when it’s done.</li>
              </ol>
            </EmptyState>
          )}

          {tasks && tasks.length > 0 && (
            <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
              {STAGES.map((s) => {
                const list = s.id === 'done' ? recentDone : groups[s.id]
                return (
                  <section key={s.id} aria-labelledby={`col-${s.id}`} className="min-w-0 rounded-lg bg-slate-100/70 p-3">
                    <header className="mb-2">
                      <h2 id={`col-${s.id}`} className="text-sm font-semibold text-slate-800">
                        {s.label} <span className="font-normal text-slate-500">({groups[s.id].length})</span>
                      </h2>
                      <p className="text-[11px] text-slate-500">{s.hint}</p>
                    </header>
                    <div className="space-y-2">
                      {list.map((t) => (
                        <TaskCard key={t.id} task={t} onChanged={reload} showOwner={false} />
                      ))}
                      {list.length === 0 && <p className="py-3 text-center text-xs text-slate-400">Nothing here</p>}
                      {s.id === 'done' && groups.done.length > recentDone.length && (
                        <p className="text-center text-xs text-slate-500">
                          Showing your 5 most recent. <Link to={`/board?owner=${me.id}&stage=done`} className="underline">See all</Link>
                        </p>
                      )}
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <Card className="p-4">
            <h2 className="text-sm font-semibold text-slate-900">Your tracks & who to ask</h2>
            {myTracks.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">
                You’re not in a track yet. An admin can add you on the Members page.
              </p>
            ) : (
              <ul className="mt-3 space-y-3">
                {myTracks.map((t) => {
                  const leads = leadsOf(t.id)
                  return (
                    <li key={t.id}>
                      <TrackChip track={t} />
                      <p className="mt-1 text-xs text-slate-600">{t.description}</p>
                      <p className="mt-1 text-xs text-slate-700">
                        Lead:{' '}
                        {leads.length
                          ? leads.map((l, i) => (
                              <span key={l.id}>
                                {i > 0 && ', '}
                                {l.email ? <a className="underline" href={`mailto:${l.email}`}>{l.full_name}</a> : l.full_name}
                              </span>
                            ))
                          : 'none yet'}
                      </p>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
          <Card className="p-4 text-sm text-slate-700">
            <h2 className="font-semibold text-slate-900">How tasks work</h2>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
              <li><b>Owner</b> does the work. <b>Backup</b> can step in and knows the details.</li>
              <li>Each task says what <b>“done” looks like</b>. Open it to read that first.</li>
              <li>Stuck? Open the task and mark it <b>Blocked</b> with a one-line reason.</li>
              <li>A task needs <b>proof</b> (photo, file or link) before it can be Done.</li>
            </ul>
          </Card>
        </aside>
      </div>
    </>
  )
}
