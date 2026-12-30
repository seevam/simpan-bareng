import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDb } from '@/lib/db'
import { testDatabaseUrl } from './url'

process.env.DATABASE_URL = testDatabaseUrl()
const { saveDailyLog } = await import('@/server/savings')
const { getGears } = await import('@/server/gears')
const db = getDb()
const input = { rides: 12, earningsIdr: 180_000, savingIdr: 36_000 }
let budi: string
let sari: string

const at = (time: string) => vi.setSystemTime(new Date(time))
const save = (day: string, changes = {}) => saveDailyLog(db, budi, day, { ...input, ...changes })

beforeEach(async () => {
  // Only the clock, so the database connection keeps working.
  vi.useFakeTimers({ toFake: ['Date'] })
  await db.user.deleteMany()
  budi = (await db.user.create({ data: { clerkId: 'budi' } })).id
  sari = (await db.user.create({ data: { clerkId: 'sari' } })).id
})
afterEach(() => vi.useRealTimers())
afterAll(() => db.$disconnect())

describe('Gears', () => {
  it('come once a day, however many logs are saved or changed', async () => {
    at('2026-12-30T03:00:00Z')
    expect((await save('2026-12-30')).gears).toEqual({ added: 5, total: 5 })
    expect((await save('2026-12-30')).gears).toEqual({ added: 0, total: 5 })
    expect((await save('2026-12-30', { rides: 15 })).gears).toEqual({ added: 0, total: 5 })
    expect((await save('2026-12-29')).gears).toEqual({ added: 0, total: 5 })
    expect(await getGears(db, budi)).toEqual({ total: 5, earnedToday: true })
    expect(await db.gearAward.findMany()).toMatchObject([
      { userId: budi, amount: 5, reason: 'daily_log', awardedOn: new Date('2026-12-30') },
    ])
  })

  it('come once when saves overlap', async () => {
    at('2026-12-30T03:00:00Z')
    const saves = await Promise.all(['2026-12-30', '2026-12-30', '2026-12-29', '2026-12-28'].map((day) => save(day)))
    expect(saves.map(({ gears }) => gears.added).sort()).toEqual([0, 0, 0, 5])
    expect((await getGears(db, budi)).total).toBe(5)
  })

  it('start again at midnight in Jakarta', async () => {
    at('2026-12-30T16:59:00Z')
    await save('2026-12-30')
    at('2026-12-30T17:01:00Z')
    expect(await getGears(db, budi)).toEqual({ total: 5, earnedToday: false })
    // Changing yesterday's log is not a new contribution.
    expect((await save('2026-12-30', { rides: 9 })).gears.added).toBe(0)
    expect((await save('2026-12-31')).gears).toEqual({ added: 5, total: 10 })
  })

  it('belong to one driver', async () => {
    at('2026-12-30T03:00:00Z')
    await save('2026-12-30')
    expect(await getGears(db, sari)).toEqual({ total: 0, earnedToday: false })
  })

  it('are not given when the log cannot be saved', async () => {
    at('2026-12-30T03:00:00Z')
    await expect(save('2026-12-30', { earningsIdr: -1 })).rejects.toThrow()
    expect((await getGears(db, budi)).total).toBe(0)
  })
})
