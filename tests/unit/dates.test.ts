import { describe, expect, it } from 'vitest'
import { addDays, canLogFor, isIsoDate, todayInJakarta, weekOf } from '@/lib/dates'

describe('dates', () => {
  it('changes day at midnight in Jakarta, not UTC', () => {
    expect(todayInJakarta(new Date('2026-12-22T16:59:59Z'))).toBe('2026-12-22')
    expect(todayInJakarta(new Date('2026-12-22T17:00:00Z'))).toBe('2026-12-23')
  })

  it('runs weeks Monday to Sunday', () => {
    const week = { start: '2026-12-28', end: '2027-01-03' }
    expect(weekOf('2026-12-28')).toEqual(week)
    expect(weekOf('2027-01-03')).toEqual(week)
    expect(weekOf('2026-12-27').end).toBe('2026-12-27')
  })

  it('adds days across months', () => expect(addDays('2027-03-01', -1)).toBe('2027-02-28'))

  it('rejects days that do not exist', () => {
    expect(isIsoDate('2026-02-30')).toBe(false)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('2026-2-3')).toBe(false)
  })

  it('accepts logs for today and the past 7 days only', () => {
    const today = '2026-12-22'
    expect(canLogFor(today, today)).toBe(true)
    expect(canLogFor('2026-12-15', today)).toBe(true)
    expect(canLogFor('2026-12-14', today)).toBe(false)
    expect(canLogFor('2026-12-23', today)).toBe(false)
    expect(canLogFor('nonsense', today)).toBe(false)
  })
})
