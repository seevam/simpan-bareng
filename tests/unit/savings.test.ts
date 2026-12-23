import { describe, expect, it } from 'vitest'
import { isUuid } from '@/lib/check'
import { loggableDays } from '@/lib/dates'
import { newId } from '@/lib/new-id'
import { checkDailyLog, checkSavingsEntry, costSharePercent, goalPercent } from '@/lib/savings'

const today = '2026-12-22'
const entry = { id: '0b0e8a52-5c1c-4d55-9d53-0d6b8a3e1f11', type: 'add', amountIdr: 20_000, entryDate: today }

describe('savings rules', () => {
  it('makes ids the server accepts', () => {
    const ids = Array.from({ length: 50 }, newId)
    expect(ids.every(isUuid)).toBe(true)
    expect(new Set(ids).size).toBe(50)
  })

  it('offers today and the 7 days before it', () => {
    expect(loggableDays(today)).toHaveLength(8)
    expect(loggableDays(today).at(-1)).toBe('2026-12-15')
  })

  it('accepts a day off and lists every bad field', () => {
    expect(checkDailyLog({ rides: 0, earningsIdr: 0, savingIdr: 0 }).ok).toBe(true)
    expect(checkDailyLog({ rides: 201, earningsIdr: -1, savingIdr: null })).toEqual({
      ok: false,
      fields: ['rides', 'earningsIdr', 'savingIdr'],
    })
  })

  it.each([
    ['id', 'x'],
    ['type', 'withdraw'],
    ['amountIdr', 0],
    ['amountIdr', -5],
    ['entryDate', '2026-12-23'],
    ['entryDate', '2025-12-21'],
    ['entryDate', ''],
  ])('rejects an entry with %s = %s', (field, value) => {
    expect(checkSavingsEntry({ ...entry, [field]: value }, today)).toEqual({ ok: false, fields: [field] })
  })

  it('shows 100% only once the goal is reached', () => {
    expect(goalPercent(0, 1_000)).toBe(0)
    expect(goalPercent(999_999, 1_000_000)).toBe(99)
    expect(goalPercent(3_000_000, 1_000_000)).toBe(100)
  })

  it('hides the cost share without earnings and never rounds a cost to 0%', () => {
    expect(costSharePercent(50_000, 0)).toBeNull()
    expect(costSharePercent(0, 500_000)).toBe(0)
    expect(costSharePercent(1_000, 500_000)).toBe(1)
    expect(costSharePercent(125_000, 500_000)).toBe(25)
    expect(costSharePercent(750_000, 500_000)).toBe(150)
  })
})
