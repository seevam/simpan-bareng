import { PrismaPg } from '@prisma/adapter-pg'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { PrismaClient } from '@/generated/prisma/client'
import { fromDbDate, toDbDate } from '@/lib/dates'
import { testDatabaseUrl } from './url'

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: testDatabaseUrl() }) })
const day = toDbDate('2026-12-22')
let userId: string

beforeEach(async () => {
  await db.user.deleteMany()
  userId = (await db.user.create({ data: { clerkId: 'driver_1' } })).id
})
afterAll(() => db.$disconnect())

const newLog = () => db.dailyLog.create({ data: { userId, logDate: day, rides: 12, earningsIdr: 180_000 } })
const newExpense = () =>
  db.expense.create({ data: { userId, expenseDate: day, category: 'repair', amountIdr: 50_000 } })

describe('schema', () => {
  it('starts users as Indonesian-speaking, non-test drivers', async () => {
    expect(await db.user.findUniqueOrThrow({ where: { id: userId } })).toMatchObject({
      language: 'id',
      role: 'driver',
      isTest: false,
      consentedAt: null,
    })
  })

  it('stores the Jakarta calendar day unchanged', async () => {
    const { id } = await newLog()
    const [row] = await db.$queryRaw<{ day: string }[]>`SELECT log_date::text AS day FROM daily_logs`
    expect(row?.day).toBe('2026-12-22')
    expect(fromDbDate((await db.dailyLog.findUniqueOrThrow({ where: { id } })).logDate)).toBe('2026-12-22')
  })

  it('allows one log per driver per day', async () => {
    await newLog()
    await expect(newLog()).rejects.toMatchObject({ code: 'P2002' })
    const other = await db.user.create({ data: { clerkId: 'driver_2' } })
    await db.dailyLog.create({ data: { userId: other.id, logDate: day, rides: 1, earningsIdr: 0 } })
  })

  it('links at most one savings entry to a log or an expense', async () => {
    const log = await newLog()
    const add = { userId, entryDate: day, type: 'add', amountIdr: 36_000, dailyLogId: log.id } as const
    await db.savingsEntry.create({ data: add })
    await expect(db.savingsEntry.create({ data: add })).rejects.toMatchObject({ code: 'P2002' })

    const expense = await newExpense()
    const use = { userId, entryDate: day, type: 'use', amountIdr: 20_000, expenseId: expense.id } as const
    await db.savingsEntry.create({ data: use })
    await expect(db.savingsEntry.create({ data: use })).rejects.toMatchObject({ code: 'P2002' })
  })

  it('lets a log only add money and an expense only use it', async () => {
    const log = await newLog()
    const expense = await newExpense()
    const base = { userId, entryDate: day, amountIdr: 1_000 }
    await expect(db.savingsEntry.create({ data: { ...base, type: 'use', dailyLogId: log.id } })).rejects.toThrow(
      /daily_log_adds_check/,
    )
    await expect(db.savingsEntry.create({ data: { ...base, type: 'add', expenseId: expense.id } })).rejects.toThrow(
      /expense_uses_check/,
    )
  })

  it('rejects impossible amounts', async () => {
    await expect(
      db.savingsEntry.create({ data: { userId, entryDate: day, type: 'add', amountIdr: 0 } }),
    ).rejects.toThrow(/amount_check/)
    await expect(db.dailyLog.create({ data: { userId, logDate: day, rides: -1, earningsIdr: 0 } })).rejects.toThrow(
      /rides_check/,
    )
    await expect(db.feedback.create({ data: { userId, rating: 6 } })).rejects.toThrow(/rating_check/)
  })

  it('deletes the linked savings entry with its expense', async () => {
    const expense = await newExpense()
    await db.savingsEntry.create({
      data: { userId, entryDate: day, type: 'use', amountIdr: 20_000, expenseId: expense.id },
    })
    await db.expense.delete({ where: { id: expense.id } })
    expect(await db.savingsEntry.count()).toBe(0)
  })

  it('removes everything a driver recorded when the user is deleted', async () => {
    const log = await newLog()
    await newExpense()
    await db.savingsEntry.create({
      data: { userId, entryDate: day, type: 'add', amountIdr: 36_000, dailyLogId: log.id },
    })
    await db.driverSettings.create({
      data: {
        userId,
        bikeModel: 'Honda Beat',
        odometerKm: 28_450,
        odometerDate: new Date('2026-01-01'),
        goalIdr: 1_000_000,
      },
    })
    await db.feedback.create({ data: { userId, rating: 5 } })
    await db.event.create({ data: { userId, name: 'app_opened' } })

    await db.gearAward.create({ data: { userId, amount: 5, reason: 'daily_log', awardedOn: new Date('2026-12-30') } })

    await db.user.delete({ where: { id: userId } })

    const left = await Promise.all([
      db.dailyLog.count(),
      db.expense.count(),
      db.savingsEntry.count(),
      db.driverSettings.count(),
      db.feedback.count(),
      db.event.count(),
      db.gearAward.count(),
    ])
    expect(left).toEqual([0, 0, 0, 0, 0, 0, 0])
  })
})
