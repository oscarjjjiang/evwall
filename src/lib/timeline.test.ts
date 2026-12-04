import { describe, expect, it } from 'vitest'
import { escapeHtml } from './escape'
import { makeTask } from './test-utils'
import { toGanttTasks } from './timeline'
import type { Track } from './types'

const track = (id: string, position: number, color: string) => ({ id, position, color, name: id }) as Track
const tracks = [track('build', 1, '#2563eb'), track('media', 2, '#9333ea')]

describe('toGanttTasks', () => {
  it('escapes task titles, because the chart renders them as HTML', () => {
    const { bars } = toGanttTasks([makeTask({ title: '<img src=x onerror=alert(1)>', due_date: '2026-12-04' })], tracks)
    expect(bars[0].name).toBe('&lt;img src=x onerror=alert(1)&gt;')
    expect(bars[0].name).not.toContain('<')
  })

  it('makes one-day bars from a lone date, and lists undated tasks separately', () => {
    const due = makeTask({ due_date: '2026-12-10' })
    const start = makeTask({ start_date: '2026-12-01' })
    const none = makeTask()
    const { bars, undated } = toGanttTasks([due, start, none], tracks)
    expect(bars.find((b) => b.id === due.id)).toMatchObject({ start: '2026-12-10', end: '2026-12-10' })
    expect(bars.find((b) => b.id === start.id)).toMatchObject({ start: '2026-12-01', end: '2026-12-01' })
    expect(undated).toEqual([none])
  })

  it('groups bars by track order and colours them by track', () => {
    const m = makeTask({ track_id: 'media', start_date: '2026-12-01', due_date: '2026-12-02' })
    const b = makeTask({ track_id: 'build', start_date: '2026-12-05', due_date: '2026-12-06' })
    const { bars } = toGanttTasks([m, b], tracks)
    expect(bars.map((x) => x.id)).toEqual([b.id, m.id])
    expect(bars[0].color_progress).toBe('#2563eb')
  })

  it('draws a link as an arrow from the earlier task to the later one', () => {
    const a = makeTask({ id: 'a', due_date: '2026-12-01' })
    const c = makeTask({ id: 'c', due_date: '2026-12-09' })
    const { bars } = toGanttTasks([a, c], tracks, [{ task_a: 'c', task_b: 'a' } as never])
    expect(bars.find((x) => x.id === 'c')?.dependencies).toBe('a')
    expect(bars.find((x) => x.id === 'a')?.dependencies).toBe('')
  })
})

describe('escapeHtml', () => {
  it('escapes all five special characters', () => {
    expect(escapeHtml(`<a href="x">Tom & Jerry's</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&#39;s&lt;/a&gt;')
  })
})
