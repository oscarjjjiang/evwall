import { friendlyError } from './errors'
import { supabase } from './supabase'
import { STAGES, type Stage, type Task } from './types'

/** Move a task to a new stage. Returns a friendly error message, or null on success. */
export async function setStage(taskId: string, stage: Stage): Promise<string | null> {
  const { error } = await supabase.from('tasks').update({ stage }).eq('id', taskId)
  return error ? friendlyError(error) : null
}

export function nextStage(s: Stage): Stage | null {
  const i = STAGES.findIndex((x) => x.id === s)
  return i < STAGES.length - 1 ? STAGES[i + 1].id : null
}
export function prevStage(s: Stage): Stage | null {
  const i = STAGES.findIndex((x) => x.id === s)
  return i > 0 ? STAGES[i - 1].id : null
}

/** Sort: blocked first, then by due date (no date last), then title. */
export function compareTasks(a: Task, b: Task): number {
  if (a.is_blocked !== b.is_blocked) return a.is_blocked ? -1 : 1
  if (a.due_date !== b.due_date) {
    if (!a.due_date) return 1
    if (!b.due_date) return -1
    return a.due_date < b.due_date ? -1 : 1
  }
  return a.title.localeCompare(b.title)
}

export function groupByStage(tasks: Task[]): Record<Stage, Task[]> {
  const groups = { not_started: [], in_progress: [], in_review: [], done: [] } as Record<Stage, Task[]>
  for (const t of tasks) groups[t.stage].push(t)
  for (const s of Object.keys(groups) as Stage[]) groups[s].sort(compareTasks)
  return groups
}
