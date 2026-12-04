import { useState } from 'react'
import { Link } from 'react-router'
import { dueLabel } from '../lib/dates'
import { useDirectory } from '../lib/session'
import { nextStage, prevStage, setStage } from '../lib/tasks'
import { stageLabel, type Task } from '../lib/types'
import ProofUploader from './ProofUploader'
import { Badge, cx, TrackChip } from './ui'

const DUE_TONE = {
  overdue: 'text-red-700 font-medium',
  soon: 'text-amber-700 font-medium',
  normal: 'text-slate-600',
  done: 'text-slate-500',
  none: 'text-slate-400',
}

/** Compact task card with optional ← → stage buttons. */
export default function TaskCard({
  task,
  onChanged,
  showOwner = true,
}: {
  task: Task
  onChanged?: () => void
  showOwner?: boolean
}) {
  const { trackById, profileById, canEditTask, me } = useDirectory()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showProof, setShowProof] = useState(false)
  const track = trackById(task.track_id)
  const owner = profileById(task.owner_id)
  const due = dueLabel(task.due_date, task.stage === 'done')
  const editable = canEditTask(task)
  const prev = prevStage(task.stage)
  const next = nextStage(task.stage)
  const myRole = task.owner_id === me.id ? 'Owner' : task.backup_id === me.id ? 'Backup' : null

  async function move(stage: NonNullable<typeof next>) {
    setBusy(true)
    setError(null)
    const err = await setStage(task.id, stage)
    setBusy(false)
    if (err) setError(err)
    else onChanged?.()
  }

  return (
    <article
      className={cx(
        'rounded-lg border bg-white p-3 shadow-sm transition-shadow hover:shadow',
        task.is_blocked ? 'border-red-300 ring-1 ring-red-100' : 'border-slate-200',
      )}
    >
      <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
        <TrackChip track={track} size="sm" />
        {task.is_blocked && <Badge tone="red">Blocked</Badge>}
        {myRole && <Badge tone={myRole === 'Owner' ? 'violet' : 'sky'}>{myRole}</Badge>}
        {task.proof_required && task.stage !== 'done' && <Badge tone="amber">Proof needed</Badge>}
      </div>
      <h3 className="text-sm leading-snug font-semibold text-slate-900">
        <Link to={`/tasks/${task.id}`} className="hover:underline">
          {task.title}
        </Link>
      </h3>
      {task.is_blocked && task.blocked_reason && (
        <p className="mt-1 text-xs text-red-700">⛔ {task.blocked_reason}</p>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
        <span className={DUE_TONE[due.tone]}>{due.text}</span>
        {showOwner && owner && <span className="text-slate-500">{owner.full_name}</span>}
      </div>

      {editable && (prev || next) && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
          <button
            onClick={() => setShowProof((s) => !s)}
            aria-expanded={showProof}
            className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
            aria-label={`Add proof to "${task.title}"`}
          >
            📎 Proof
          </button>
          {prev && (
            <button
              disabled={busy}
              onClick={() => move(prev)}
              className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              aria-label={`Move "${task.title}" back to ${stageLabel(prev)}`}
            >
              ← {stageLabel(prev)}
            </button>
          )}
          {next && (
            <button
              disabled={busy}
              onClick={() => move(next)}
              className="ml-auto rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              aria-label={`Move "${task.title}" to ${stageLabel(next)}`}
            >
              {stageLabel(next)} →
            </button>
          )}
        </div>
      )}
      {showProof && (
        <div className="mt-2">
          <ProofUploader
            compact
            taskId={task.id}
            onCancel={() => setShowProof(false)}
            onAdded={() => {
              setShowProof(false)
              setError(null)
              setNotice('Proof added ✓')
              onChanged?.()
            }}
          />
        </div>
      )}
      {notice && !showProof && <p className="mt-2 text-xs text-green-700" role="status">{notice}</p>}
      {error && (
        <p className="mt-2 rounded bg-red-50 px-2 py-1.5 text-xs text-red-800" role="alert">
          {error}{' '}
          {/proof/i.test(error) && (
            <Link to={`/tasks/${task.id}#proof`} className="font-medium underline">
              Add proof →
            </Link>
          )}
        </p>
      )}
    </article>
  )
}
