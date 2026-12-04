import { formatDate } from './dates'
import { SPONSOR_STATUSES, SPONSOR_SUPPORT, type Sponsor, type SponsorStatus, type Task } from './types'

export const STATUS_TONE: Record<SponsorStatus, 'slate' | 'sky' | 'violet' | 'green' | 'amber'> = {
  prospect: 'slate',
  contacted: 'sky',
  committed: 'violet',
  received: 'green',
  thanked: 'amber',
}
export const statusLabel = (s: SponsorStatus) => SPONSOR_STATUSES.find((x) => x.id === s)!.label

/** "$500 cash", "In-kind: crimp tool", "$200 + in-kind: …" */
export function supportText(s: Pick<Sponsor, 'support_type' | 'amount' | 'in_kind_description'>): string {
  const money = s.amount != null ? `$${Number(s.amount).toLocaleString()}` : null
  const kind = s.in_kind_description?.trim()
  if (s.support_type === 'cash') return money ? `${money} cash` : 'Cash'
  if (s.support_type === 'in_kind') return kind ? `In-kind: ${kind}` : 'In-kind'
  return [money, kind && `in-kind: ${kind}`].filter(Boolean).join(' + ') || SPONSOR_SUPPORT.find((x) => x.id === 'both')!.label
}

/**
 * Plain-text progress update a club can paste into an email to the sponsor.
 * Only lists work, never internal notes or people's emails.
 */
export function sponsorSummary(sponsor: Sponsor, tasks: Task[], clubName: string, trackName: (id: string) => string): string {
  const done = tasks.filter((t) => t.stage === 'done')
  const active = tasks.filter((t) => t.stage === 'in_progress' || t.stage === 'in_review')
  const planned = tasks.filter((t) => t.stage === 'not_started')
  const line = (t: Task) => `  • ${t.title} (${trackName(t.track_id)}${t.due_date && t.stage !== 'done' ? `, due ${formatDate(t.due_date)}` : ''})`

  const parts = [
    `Hi ${sponsor.name} team,`,
    '',
    `Here’s what your support has helped ${clubName} do so far.`,
  ]
  if (done.length) parts.push('', `Completed (${done.length}):`, ...done.map(line))
  if (active.length) parts.push('', `In progress (${active.length}):`, ...active.map(line))
  if (planned.length) parts.push('', `Coming up (${planned.length}):`, ...planned.map(line))
  if (!tasks.length) parts.push('', 'We’re planning the work your support makes possible and will share updates soon.')
  parts.push('', 'Thank you for backing our team!', clubName)
  return parts.join('\n')
}
