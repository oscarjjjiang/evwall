import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import ProofUploader from '../components/ProofUploader'
import { Alert, Badge, Button, ButtonLink, Card, cx, EmptyState, Input, Loading, StageBadge, TrackChip } from '../components/ui'
import { useAsync } from '../hooks/useAsync'
import { dueLabel, formatDate } from '../lib/dates'
import { friendlyError } from '../lib/errors'
import { deleteProof, isImagePath, signedUrls } from '../lib/proof'
import { useDirectory } from '../lib/session'
import { run, supabase } from '../lib/supabase'
import { setStage } from '../lib/tasks'
import { STAGES, stageLabel, type Profile, type Stage, type Task, type TaskEvent, type TaskProof } from '../lib/types'

function Person({ label, person }: { label: string; person?: Profile }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-900">
        {person ? (
          <>
            {person.full_name}
            {person.email && (
              <a href={`mailto:${person.email}`} className="ml-1.5 text-xs text-slate-500 underline">email</a>
            )}
          </>
        ) : (
          <span className="text-slate-400">—</span>
        )}
      </dd>
    </div>
  )
}

function eventText(e: TaskEvent): string {
  switch (e.kind) {
    case 'created': return 'created the task'
    case 'stage_changed': return `moved it from ${stageLabel(e.from_stage!)} to ${stageLabel(e.to_stage!)}`
    case 'blocked': return `marked it blocked: “${e.note}”`
    case 'unblocked': return 'unblocked it'
    case 'reassigned': return 'changed the owner or backup'
    case 'proof_added': return `added proof${e.note ? `: ${e.note}` : ''}`
    case 'proof_removed': return `removed proof${e.note ? `: ${e.note}` : ''}`
  }
}

export default function TaskDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const dir = useDirectory()
  const { trackById, profileById, canEditTask, canManageTrack, leadsOf } = dir

  const { data, error, loading, reload } = useAsync(async () => {
    const [taskRes, proofs, events] = await Promise.all([
      supabase.from('tasks').select('*').eq('id', id).maybeSingle(),
      run(supabase.from('task_proof').select('*').eq('task_id', id).order('created_at')),
      run(supabase.from('task_events').select('*').eq('task_id', id).order('created_at', { ascending: false }).limit(50)),
    ])
    if (taskRes.error) throw taskRes.error
    const task: Task | null = taskRes.data
    return { task, proofs, events }
  }, [id])

  const [urls, setUrls] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [blockReason, setBlockReason] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [sponsorName, setSponsorName] = useState<string | null>(null)

  const task = data?.task
  const proofs = data?.proofs ?? []

  useEffect(() => {
    const paths = proofs.map((p) => p.storage_path).filter((p): p is string => !!p)
    signedUrls(paths).then(setUrls).catch(() => setUrls({}))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proofs.map((p) => p.id).join()])

  useEffect(() => {
    if (!task?.sponsor_id) return setSponsorName(null)
    supabase.from('sponsors').select('name').eq('id', task.sponsor_id).single().then(({ data }) => setSponsorName(data?.name ?? null))
  }, [task?.sponsor_id])

  // Scroll to #proof when arriving from a "Add proof →" link.
  useEffect(() => {
    if (task && window.location.hash) document.querySelector(window.location.hash)?.scrollIntoView()
  }, [task])

  if (loading && !data) return <Loading />
  if (error) return <Alert>{error}</Alert>
  if (!task)
    return (
      <EmptyState title="Task not found" action={<ButtonLink to="/board">Back to the board</ButtonLink>}>
        It may have been deleted.
      </EmptyState>
    )

  const track = trackById(task.track_id)
  const editable = canEditTask(task)
  const manageable = canManageTrack(task.track_id)
  const due = dueLabel(task.due_date, task.stage === 'done')
  const currentIdx = STAGES.findIndex((s) => s.id === task.stage)

  async function act(fn: () => Promise<unknown>, success?: string) {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
      if (success) setMsg({ tone: 'success', text: success })
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: friendlyError(e) })
    }
    setBusy(false)
  }

  const moveTo = (stage: Stage) =>
    act(async () => {
      const err = await setStage(task.id, stage)
      if (err) throw new Error(err)
    })

  async function block(e: FormEvent) {
    e.preventDefault()
    await act(async () => {
      const { error } = await supabase.rpc('block_task', { p_task_id: task!.id, p_reason: blockReason })
      if (error) throw error
      setBlockReason('')
    }, 'Marked blocked. It now shows at the top of the Weekly Review.')
  }

  const unblock = () =>
    act(async () => {
      const { error } = await supabase.from('tasks').update({ is_blocked: false }).eq('id', task.id)
      if (error) throw error
    }, 'Unblocked.')

  const removeTask = () =>
    act(async () => {
      const { error } = await supabase.from('tasks').delete().eq('id', task.id)
      if (error) throw error
      navigate('/board', { replace: true })
    })

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/board" className="text-sm text-slate-500 hover:underline">← Board</Link>

      {/* Header */}
      <div className="mt-3 mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <TrackChip track={track} />
            <StageBadge stage={task.stage} />
            {task.is_blocked && <Badge tone="red">Blocked</Badge>}
            {task.proof_required && <Badge tone="amber">Proof required for Done</Badge>}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{task.title}</h1>
        </div>
        {manageable && (
          <div className="flex gap-2">
            <ButtonLink to={`/tasks/${task.id}/edit`} variant="secondary">Edit</ButtonLink>
            {confirmDelete ? (
              <>
                <Button variant="danger" onClick={removeTask} disabled={busy}>Delete for good</Button>
                <Button variant="ghost" onClick={() => setConfirmDelete(false)}>Keep</Button>
              </>
            ) : (
              <Button variant="ghost" onClick={() => setConfirmDelete(true)}>Delete</Button>
            )}
          </div>
        )}
      </div>

      {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}

      {/* Stage stepper */}
      <Card className="mb-6 p-4">
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Stage">
          {STAGES.map((s, i) => {
            const current = s.id === task.stage
            return (
              <li key={s.id}>
                <button
                  disabled={!editable || current || busy}
                  onClick={() => moveTo(s.id)}
                  aria-current={current ? 'step' : undefined}
                  className={cx(
                    'w-full rounded-md border px-3 py-2 text-left text-sm transition-colors',
                    current ? 'border-slate-900 bg-slate-900 text-white' : i < currentIdx ? 'border-slate-300 bg-slate-100 text-slate-600' : 'border-slate-200 bg-white text-slate-700',
                    editable && !current && 'hover:border-slate-400',
                    !editable && 'cursor-default',
                  )}
                >
                  <span className="block font-medium">{i + 1}. {s.label}</span>
                  <span className={cx('block text-[11px]', current ? 'text-slate-300' : 'text-slate-500')}>{s.hint}</span>
                </button>
              </li>
            )
          })}
        </ol>
        {!editable && <p className="mt-2 text-xs text-slate-500">Only the owner, backup, track lead or an admin can change the stage.</p>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          {/* Definition of done */}
          <section className="rounded-lg border-2 border-emerald-200 bg-emerald-50/60 p-4">
            <h2 className="text-sm font-semibold text-emerald-900">✅ What “done” looks like</h2>
            <p className="mt-1 text-sm whitespace-pre-wrap text-emerald-950">
              {task.definition_of_done || <span className="text-emerald-800/70 italic">Not written yet. Ask the track lead to add it.</span>}
            </p>
          </section>

          {task.description && (
            <section>
              <h2 className="mb-1 text-sm font-semibold text-slate-900">Details</h2>
              <p className="text-sm whitespace-pre-wrap text-slate-700">{task.description}</p>
            </section>
          )}

          {/* Blocked */}
          <section aria-labelledby="blocked-h">
            <h2 id="blocked-h" className="mb-2 text-sm font-semibold text-slate-900">Blocked?</h2>
            {task.is_blocked ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
                <p className="font-medium text-red-900">⛔ {task.blocked_reason}</p>
                <p className="mt-1 text-xs text-red-800/80">
                  Flagged by {profileById(task.blocked_by)?.full_name ?? 'someone'}
                  {task.blocked_at && ` on ${formatDate(task.blocked_at.slice(0, 10))}`}
                </p>
                {editable && (
                  <Button size="sm" variant="secondary" className="mt-2" onClick={unblock} disabled={busy}>
                    It’s unblocked now
                  </Button>
                )}
              </div>
            ) : (
              <form onSubmit={block} className="flex flex-wrap gap-2">
                <Input
                  className="min-w-0 flex-1"
                  placeholder="What’s stopping this? One line, e.g. “Waiting for parts from sponsor”"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  maxLength={200}
                  aria-label="Reason it is blocked"
                />
                <Button type="submit" variant="secondary" disabled={busy || !blockReason.trim()}>Mark blocked</Button>
              </form>
            )}
          </section>

          {/* Proof */}
          <section id="proof" aria-labelledby="proof-h" className="scroll-mt-20">
            <h2 id="proof-h" className="mb-1 text-sm font-semibold text-slate-900">
              Proof <span className="font-normal text-slate-500">({proofs.length})</span>
            </h2>
            <p className="mb-3 text-xs text-slate-500">
              {task.proof_required
                ? 'This task needs at least one proof before it can be marked Done.'
                : 'Optional: photos, files or links that show the work. Great for sponsors and for the next team.'}
            </p>
            {proofs.length > 0 && (
              <ul className="mb-3 grid gap-3 sm:grid-cols-2">
                {proofs.map((p: TaskProof) => {
                  const href = p.kind === 'url' ? p.url! : urls[p.storage_path!]
                  return (
                    <li key={p.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      {p.kind === 'file' && isImagePath(p.storage_path!) && href && (
                        <a href={href} target="_blank" rel="noreferrer">
                          <img src={href} alt={p.caption || 'Proof photo'} className="h-40 w-full bg-slate-100 object-cover" loading="lazy" />
                        </a>
                      )}
                      <div className="p-3 text-sm">
                        {href ? (
                          <a href={href} target="_blank" rel="noreferrer" className="font-medium break-all text-slate-900 underline">
                            {p.caption || (p.kind === 'url' ? p.url : 'Open file')}
                          </a>
                        ) : (
                          <span className="text-slate-500">{p.caption || 'File'}</span>
                        )}
                        <p className="mt-1 text-xs text-slate-500">
                          {p.kind === 'url' ? '🔗 Link' : '📎 File'} · {profileById(p.uploaded_by)?.full_name ?? 'someone'} · {formatDate(p.created_at.slice(0, 10))}
                        </p>
                        {editable && (
                          <button className="mt-1 text-xs text-red-700 hover:underline" disabled={busy} onClick={() => act(() => deleteProof(p), 'Proof removed.')}>
                            Remove
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            {editable ? (
              <ProofUploader taskId={task.id} onAdded={() => { setMsg({ tone: 'success', text: 'Proof added ✓' }); reload() }} />
            ) : (
              proofs.length === 0 && <p className="text-sm text-slate-500">No proof yet.</p>
            )}
          </section>


          {/* Activity */}
          <section aria-labelledby="act-h">
            <h2 id="act-h" className="mb-2 text-sm font-semibold text-slate-900">Activity</h2>
            <ol className="space-y-2 border-l-2 border-slate-200 pl-4">
              {data!.events.map((e) => (
                <li key={e.id} className="text-sm text-slate-700">
                  <b className="font-medium text-slate-900">{profileById(e.actor_id)?.full_name ?? 'Someone'}</b> {eventText(e)}
                  <span className="ml-2 text-xs text-slate-400">{new Date(e.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <Card className="p-4">
            <dl className="space-y-3">
              <Person label="Owner (does the work)" person={profileById(task.owner_id)} />
              <Person label="Backup (can step in)" person={profileById(task.backup_id)} />
              <div>
                <dt className="text-xs text-slate-500">Track lead (ask them if stuck)</dt>
                <dd className="text-sm text-slate-900">{leadsOf(task.track_id).map((l) => l.full_name).join(', ') || '—'}</dd>
              </div>
            </dl>
          </Card>
          <Card className="p-4">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-xs text-slate-500">Start</dt><dd>{formatDate(task.start_date, true)}</dd></div>
              <div>
                <dt className="text-xs text-slate-500">Due</dt>
                <dd>{formatDate(task.due_date, true)}</dd>
                {task.due_date && task.stage !== 'done' && (
                  <dd className={cx('text-xs', due.tone === 'overdue' ? 'text-red-700' : 'text-slate-500')}>{due.text}</dd>
                )}
              </div>
              {task.car_part && <div className="col-span-2"><dt className="text-xs text-slate-500">Part</dt><dd>{task.car_part}</dd></div>}
              {task.sponsor_id && (
                <div className="col-span-2">
                  <dt className="text-xs text-slate-500">Sponsor</dt>
                  <dd><Link to={`/sponsors/${task.sponsor_id}`} className="underline">{sponsorName ?? 'View sponsor'}</Link></dd>
                </div>
              )}
              <div className="col-span-2"><dt className="text-xs text-slate-500">Created by</dt><dd>{profileById(task.created_by)?.full_name ?? '—'}</dd></div>
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  )
}
