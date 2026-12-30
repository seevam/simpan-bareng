import type { Prisma, PrismaClient } from '@/generated/prisma/client'
import { toDbDate, type IsoDate } from '@/lib/dates'
import type { DailyLogInput, SavingsEntryInput } from '@/lib/savings'
import { awardDailyGears, getGears } from './gears'

type Tx = Prisma.TransactionClient

/** The change would have taken the balance this far below zero. Nothing was saved. */
export class InsufficientBalance extends Error {
  constructor(readonly shortfallIdr: number) {
    super(`Balance would be ${shortfallIdr} below zero`)
  }
}

/** No such entry for this driver, or it belongs to a log or expense and must be changed there. */
export class EntryNotFound extends Error {}

/** Balance = total added - total used. */
export async function getBalance(db: Tx, userId: string): Promise<number> {
  const totals = await db.savingsEntry.groupBy({ by: ['type'], where: { userId }, _sum: { amountIdr: true } })
  const total = (type: 'add' | 'use') => totals.find((row) => row.type === type)?._sum.amountIdr ?? 0
  return total('add') - total('use')
}

/**
 * Every write to savings_entries must go through here. It runs one driver's changes one at a
 * time, undoes any that would leave the balance below zero, and notes when the goal is reached.
 */
export async function changeSavings(db: PrismaClient, userId: string, change: (tx: Tx) => Promise<void>) {
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR NO KEY UPDATE`
    const before = await getBalance(tx, userId)
    await change(tx)
    const balanceIdr = await getBalance(tx, userId)
    if (balanceIdr < 0) throw new InsufficientBalance(-balanceIdr)

    const settings = await tx.driverSettings.findUnique({ where: { userId } })
    const goalReached = settings !== null && before < settings.goalIdr && balanceIdr >= settings.goalIdr
    if (goalReached) {
      await tx.event.create({ data: { userId, name: 'goal_reached', properties: { goalIdr: settings.goalIdr } } })
    }
    return { balanceIdr, goalReached }
  })
}

/**
 * Creates or updates that day's log and its one linked saving. A saving of 0 removes the link.
 * A new log also earns Gears, once per Jakarta day. Changing an old log does not.
 */
export async function saveDailyLog(db: PrismaClient, userId: string, day: IsoDate, input: DailyLogInput) {
  let gears = { added: 0, total: 0 }
  const saved = await changeSavings(db, userId, async (tx) => {
    const logDate = toDbDate(day)
    const values = { rides: input.rides, earningsIdr: input.earningsIdr }
    const isNew = (await tx.dailyLog.count({ where: { userId, logDate } })) === 0
    const log = await tx.dailyLog.upsert({
      where: { userId_logDate: { userId, logDate } },
      create: { userId, logDate, ...values },
      update: values,
      include: { savingsEntry: true },
    })
    await tx.event.create({ data: { userId, name: 'daily_log_saved', properties: { date: day } } })

    if (input.savingIdr === 0) {
      await tx.savingsEntry.deleteMany({ where: { dailyLogId: log.id } })
    } else if (log.savingsEntry) {
      await tx.savingsEntry.update({ where: { dailyLogId: log.id }, data: { amountIdr: input.savingIdr } })
    } else {
      await tx.savingsEntry.create({
        data: { userId, entryDate: logDate, type: 'add', amountIdr: input.savingIdr, dailyLogId: log.id },
      })
      await tx.event.create({ data: { userId, name: 'savings_added' } })
    }

    const added = isNew ? await awardDailyGears(tx, userId) : 0
    gears = { added, total: (await getGears(tx, userId)).total }
  })
  return { ...saved, gears }
}

/** Records money added or used by hand. Sending the same id again changes that entry. */
export function saveManualEntry(db: PrismaClient, userId: string, { id, ...input }: SavingsEntryInput) {
  return changeSavings(db, userId, async (tx) => {
    const values = { ...input, entryDate: toDbDate(input.entryDate) }
    const existing = await tx.savingsEntry.findUnique({ where: { id } })
    if (existing) {
      if (existing.userId !== userId || existing.dailyLogId || existing.expenseId) throw new EntryNotFound()
      await tx.savingsEntry.update({ where: { id }, data: values })
      return
    }
    await tx.savingsEntry.create({ data: { id, userId, ...values } })
    await tx.event.create({ data: { userId, name: input.type === 'add' ? 'savings_added' : 'savings_used' } })
  })
}

export function deleteManualEntry(db: PrismaClient, userId: string, id: string) {
  return changeSavings(db, userId, async (tx) => {
    const { count } = await tx.savingsEntry.deleteMany({
      where: { id, userId, dailyLogId: null, expenseId: null },
    })
    if (count === 0) throw new EntryNotFound()
  })
}
