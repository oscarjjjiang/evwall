import { daysBetween, weekRange } from './dates'
import { compareTasks } from './tasks'
import type { Task } from './types'

export type ReviewBuckets = {
  week: { start: string; end: string }
  /** Every unfinished blocked task: always first, whatever its date. */
  blocked: Task[]
  /** Unfinished, not blocked, due before today. */
  overdue: Task[]
  /** Unfinished, not blocked, due from today to the end of this week. */
  dueThisWeek: Task[]
}

/**
 * Sort tasks into the Weekly Review groups. Each task appears in at most one
 * group, in priority order: blocked > overdue > due this week. Done tasks are ignored.
 */
export function reviewBuckets(tasks: Task[], today: string, weekStartsOn = 1): ReviewBuckets {
  const week = weekRange(today, weekStartsOn)
  const open = tasks.filter((t) => t.stage !== 'done')
  const blocked = open.filter((t) => t.is_blocked)
  const rest = open.filter((t) => !t.is_blocked && t.due_date)
  const overdue = rest.filter((t) => daysBetween(today, t.due_date!) < 0)
  const dueThisWeek = rest.filter((t) => t.due_date! >= today && t.due_date! <= week.end)
  return {
    week,
    blocked: blocked.sort(compareTasks),
    overdue: overdue.sort(compareTasks),
    dueThisWeek: dueThisWeek.sort(compareTasks),
  }
}
