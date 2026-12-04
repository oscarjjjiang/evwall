import { describe, expect, it } from 'vitest'
import { reviewBuckets } from './review'
import { makeTask } from './test-utils'

const today = '2026-12-04' // a Friday; the Monday-start week is Nov 30 – Dec 6

describe('Weekly Review grouping', () => {
  it('puts blocked first, then overdue, then due this week', () => {
    const blocked = makeTask({ title: 'blocked', is_blocked: true, blocked_reason: 'x', due_date: '2026-12-01' })
    const overdue = makeTask({ title: 'overdue', due_date: '2026-12-03' })
    const thisWeek = makeTask({ title: 'this week', due_date: '2026-12-06' })
    const today_ = makeTask({ title: 'today', due_date: today })
    const nextWeek = makeTask({ title: 'next week', due_date: '2026-12-07' })
    const noDate = makeTask({ title: 'no date' })
    const b = reviewBuckets([blocked, overdue, thisWeek, today_, nextWeek, noDate], today, 1)

    expect(b.blocked.map((t) => t.title)).toEqual(['blocked'])
    expect(b.overdue.map((t) => t.title)).toEqual(['overdue'])
    expect(b.dueThisWeek.map((t) => t.title).sort()).toEqual(['this week', 'today'])
  })

  it('lists each task only once (a blocked, overdue task is just "blocked")', () => {
    const t = makeTask({ is_blocked: true, due_date: '2026-11-01' })
    const b = reviewBuckets([t], today)
    expect(b.blocked).toHaveLength(1)
    expect(b.overdue).toHaveLength(0)
  })

  it('ignores Done tasks, even blocked or overdue ones', () => {
    const b = reviewBuckets([makeTask({ stage: 'done', is_blocked: true, due_date: '2026-11-01' })], today)
    expect(b.blocked.length + b.overdue.length + b.dueThisWeek.length).toBe(0)
  })

  it('respects the club’s week start', () => {
    const sat = makeTask({ due_date: '2026-12-05' })
    const sun = makeTask({ due_date: '2026-12-06' })
    // Sunday-start week is Nov 29 – Dec 5, so Sunday Dec 6 is next week.
    expect(reviewBuckets([sat, sun], today, 0).dueThisWeek).toEqual([sat])
    expect(reviewBuckets([sat, sun], today, 1).dueThisWeek).toHaveLength(2)
  })
})
