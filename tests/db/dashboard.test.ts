import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toDbDate } from '@/lib/dates'
import { testDatabaseUrl } from './url'

const session = vi.hoisted(() => ({ clerkId: null as string | null }))
vi.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: session.clerkId }), clerkClient: vi.fn() }))
process.env.DATABASE_URL = testDatabaseUrl()

const { getDb } = await import('@/lib/db')
const { getDashboard } = await import('@/server/dashboard')
const { GET } = await import('@/app/api/dashboard/route')
const db = getDb()
const GOAL = 100_000
// A Wednesday. Its week runs from Monday the 28th to Sunday the 3rd.
const today = '2026-12-30'
let userId: string

const addUser = (clerkId: string) => db.user.create({ data: { clerkId, consentedAt: new Date(), consentVersion: 2 } })
const log = (day: string, earningsIdr: number, owner = userId) =>
  db.dailyLog.create({ data: { userId: owner, logDate: toDbDate(day), rides: 10, earningsIdr } })
const spend = (day: string, amountIdr: number, owner = userId) =>
  db.expense.create({ data: { userId: owner, expenseDate: toDbDate(day), category: 'fuel', amountIdr } })

beforeEach(async () => {
  await db.user.deleteMany()
  userId = (await addUser('budi')).id
})
afterAll(() => db.$disconnect())

describe('dashboard', () => {
  it('is empty for a new driver', async () => {
    expect(await getDashboard(db, userId, GOAL, today)).toEqual({
      balanceIdr: 0,
      goalIdr: GOAL,
      goalPercent: 0,
      hasLogged: false,
      loggedToday: false,
      week: {
        start: '2026-12-28',
        end: '2027-01-03',
        hasRecords: false,
        days: expect.toSatisfy((days: { logged: boolean }[]) => days.length === 7 && days.every((d) => !d.logged)),
        rides: 0,
        earningsIdr: 0,
        bikeCostsIdr: 0,
        keptIdr: 0,
        setAsideIdr: 0,
        costSharePercent: null,
      },
    })
  })

  it('counts Monday to Sunday, across the new year, and nothing outside', async () => {
    await log('2026-12-27', 1_000_000)
    await log('2026-12-28', 150_000)
    await log('2027-01-03', 250_000)
    await log('2027-01-04', 1_000_000)
    await spend('2026-12-27', 900_000)
    await spend('2026-12-28', 60_000)
    await spend('2027-01-03', 40_000)
    await spend('2027-01-04', 900_000)
    expect(await getDashboard(db, userId, GOAL, today)).toMatchObject({
      hasLogged: true,
      loggedToday: false,
      week: { rides: 20, earningsIdr: 400_000, bikeCostsIdr: 100_000, keptIdr: 300_000, costSharePercent: 25 },
    })
  })

  it('has costs but no share when nothing was earned', async () => {
    await spend(today, 50_000)
    expect((await getDashboard(db, userId, GOAL, today)).week).toMatchObject({
      hasRecords: true,
      bikeCostsIdr: 50_000,
      costSharePercent: null,
    })
  })

  it('shows the balance against the goal, and whether today is logged', async () => {
    await log(today, 0)
    expect((await getDashboard(db, userId, GOAL, today)).week.days.filter((d) => d.logged)).toMatchObject([
      { date: today },
    ])
    await db.savingsEntry.create({ data: { userId, entryDate: toDbDate(today), type: 'add', amountIdr: 45_000 } })
    expect(await getDashboard(db, userId, GOAL, today)).toMatchObject({
      balanceIdr: 45_000,
      goalPercent: 45,
      loggedToday: true,
    })
  })

  it("never includes another driver's records", async () => {
    const other = (await addUser('sari')).id
    await log(today, 500_000, other)
    await spend(today, 50_000, other)
    expect(await getDashboard(db, userId, GOAL, today)).toMatchObject({ hasLogged: false, week: { hasRecords: false } })
  })

  it('answers only a signed-in driver who finished setup', async () => {
    session.clerkId = null
    expect((await GET()).status).toBe(401)
    session.clerkId = 'budi'
    expect((await GET()).status).toBe(409)
    await db.driverSettings.create({
      data: { userId, bikeModel: 'Beat', odometerKm: 0, odometerDate: new Date('2026-01-01'), goalIdr: GOAL },
    })
    expect(await (await GET()).json()).toMatchObject({ goalIdr: GOAL, balanceIdr: 0 })
  })
})
