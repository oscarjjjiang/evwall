// Task dates are plain calendar dates ("2026-12-04"), with no time or time zone.
// These helpers keep them that way instead of going through UTC.

export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const todayISO = () => toISO(new Date())

export function addDays(iso: string, n: number): string {
  const d = parseISO(iso)
  d.setDate(d.getDate() + n)
  return toISO(d)
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISO(b).getTime() - parseISO(a).getTime()) / 86_400_000)
}

/** First and last day of the week containing `iso`. weekStartsOn: 0 = Sunday, 1 = Monday. */
export function weekRange(iso: string, weekStartsOn = 1): { start: string; end: string } {
  const offset = (parseISO(iso).getDay() - weekStartsOn + 7) % 7
  const start = addDays(iso, -offset)
  return { start, end: addDays(start, 6) }
}

export function formatDate(iso: string | null | undefined, withYear = false): string {
  if (!iso) return '—'
  return parseISO(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(withYear ? { year: 'numeric' } : {}),
  })
}

export function formatDateTime(ts: string): string {
  return new Date(ts).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export type DueTone = 'overdue' | 'soon' | 'normal' | 'done' | 'none'

/** Human label for a due date, e.g. "Overdue by 2 days", "Due tomorrow". */
export function dueLabel(due: string | null, isDone: boolean, today = todayISO()): { text: string; tone: DueTone } {
  if (!due) return { text: 'No due date', tone: 'none' }
  if (isDone) return { text: `Due ${formatDate(due)}`, tone: 'done' }
  const diff = daysBetween(today, due)
  if (diff < 0) return { text: `Overdue by ${-diff} day${diff === -1 ? '' : 's'}`, tone: 'overdue' }
  if (diff === 0) return { text: 'Due today', tone: 'soon' }
  if (diff === 1) return { text: 'Due tomorrow', tone: 'soon' }
  if (diff <= 6) return { text: `Due in ${diff} days`, tone: 'soon' }
  return { text: `Due ${formatDate(due)}`, tone: 'normal' }
}
