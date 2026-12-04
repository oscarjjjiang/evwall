import type { GanttTask } from 'frappe-gantt'
import { escapeHtml } from './escape'
import type { Stage, Task, TaskLink, Track } from './types'

export const STAGE_PROGRESS: Record<Stage, number> = { not_started: 0, in_progress: 40, in_review: 80, done: 100 }

/**
 * Turn tasks into Gantt bars.
 *  - Tasks with only a due date (or only a start) become one-day bars.
 *  - Tasks with no dates are returned separately as `undated`.
 *  - Bars are ordered by track, then start date, so each track forms a band of colour.
 *  - Links become arrows from the earlier task to the later one.
 * All text is HTML-escaped because the chart inserts it as HTML.
 */
export function toGanttTasks(tasks: Task[], tracks: Track[], links: TaskLink[] = []) {
  const trackPos = new Map(tracks.map((t) => [t.id, t.position]))
  const trackColor = new Map(tracks.map((t) => [t.id, t.color]))
  const dated = tasks.filter((t) => t.start_date || t.due_date)
  const undated = tasks.filter((t) => !t.start_date && !t.due_date)

  const span = (t: Task) => {
    const start = t.start_date ?? t.due_date!
    const end = t.due_date ?? t.start_date!
    return end < start ? { start: end, end: start } : { start, end }
  }

  dated.sort((a, b) => {
    const pa = trackPos.get(a.track_id) ?? 0
    const pb = trackPos.get(b.track_id) ?? 0
    if (pa !== pb) return pa - pb
    return span(a).start < span(b).start ? -1 : span(a).start > span(b).start ? 1 : a.title.localeCompare(b.title)
  })

  const ids = new Set(dated.map((t) => t.id))
  const deps = new Map<string, string[]>()
  for (const l of links) {
    if (!ids.has(l.task_a) || !ids.has(l.task_b)) continue
    const a = dated.find((t) => t.id === l.task_a)!
    const b = dated.find((t) => t.id === l.task_b)!
    const [first, second] = span(a).start <= span(b).start ? [a, b] : [b, a]
    deps.set(second.id, [...(deps.get(second.id) ?? []), first.id])
  }

  const bars: GanttTask[] = dated.map((t) => {
    const { start, end } = span(t)
    const color = trackColor.get(t.track_id) ?? '#64748b'
    const classes = [t.is_blocked && 'is-blocked', t.stage === 'done' && 'is-done'].filter(Boolean).join(' ')
    return {
      id: t.id,
      name: escapeHtml(t.is_blocked ? `⛔ ${t.title}` : t.title),
      start,
      end,
      progress: STAGE_PROGRESS[t.stage],
      dependencies: (deps.get(t.id) ?? []).join(','),
      custom_class: classes || undefined,
      color: color + '59', // light fill = remaining work
      color_progress: color, // solid fill = how far along the stage is
    }
  })

  return { bars, undated }
}
