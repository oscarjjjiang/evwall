import type { Task } from './types'

/** Build a Task for tests, with sensible defaults. */
export function makeTask(over: Partial<Task> = {}): Task {
  return {
    id: over.id ?? Math.random().toString(36).slice(2),
    title: 'Task',
    description: '',
    definition_of_done: '',
    track_id: 'build',
    owner_id: 'u1',
    stage: 'in_progress',
    start_date: null,
    due_date: null,
    is_blocked: false,
    blocked_reason: null,
    blocked_at: null,
    blocked_by: null,
    car_part: null,
    sponsor_id: null,
    proof_required: false,
    created_by: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...over,
  }
}
