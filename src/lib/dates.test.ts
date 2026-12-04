import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, dueLabel, weekRange } from './dates'

describe('weekRange', () => {
  it('Monday-start week containing a Friday', () => {
    expect(weekRange('2026-12-04', 1)).toEqual({ start: '2026-11-30', end: '2026-12-06' })
  })
  it('a Sunday belongs to the week that started the Monday before', () => {
    expect(weekRange('2026-12-06', 1)).toEqual({ start: '2026-11-30', end: '2026-12-06' })
  })
  it('Sunday-start weeks', () => {
    expect(weekRange('2026-12-04', 0)).toEqual({ start: '2026-11-29', end: '2026-12-05' })
  })
})

describe('date maths', () => {
  it('crosses months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3)
  })
  it('is not thrown off by daylight-saving changes', () => {
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02')
  })
})

describe('dueLabel', () => {
  const today = '2026-12-04'
  it.each([
    ['2026-12-02', 'Overdue by 2 days', 'overdue'],
    ['2026-12-03', 'Overdue by 1 day', 'overdue'],
    ['2026-12-04', 'Due today', 'soon'],
    ['2026-12-05', 'Due tomorrow', 'soon'],
    ['2026-12-08', 'Due in 4 days', 'soon'],
  ])('%s → %s', (due, text, tone) => {
    expect(dueLabel(due, false, today)).toEqual({ text, tone })
  })
  it('no date, and done tasks are never overdue', () => {
    expect(dueLabel(null, false, today).tone).toBe('none')
    expect(dueLabel('2026-11-01', true, today).tone).toBe('done')
  })
})
