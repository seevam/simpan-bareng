import type { Prisma } from '@/generated/prisma/client'
import { addDays, fromDbDate, toDbDate, todayInJakarta, weekOf, type IsoDate } from '@/lib/dates'
import { forecastGoal, PACE_DAYS } from '@/lib/goal'
import { costSharePercent } from '@/lib/savings'

type Db = Prisma.TransactionClient

/** One Monday to Sunday week, day by day. What is kept = earnings minus recorded bike costs. */
export async function getWeek(db: Db, userId: string, day: IsoDate) {
  const { start, end } = weekOf(day)
  const inWeek = { gte: toDbDate(start), lte: toDbDate(end) }
  const [logs, expenses, added] = await Promise.all([
    db.dailyLog.findMany({ where: { userId, logDate: inWeek } }),
    db.expense.groupBy({ by: ['expenseDate'], where: { userId, expenseDate: inWeek }, _sum: { amountIdr: true } }),
    db.savingsEntry.aggregate({ where: { userId, type: 'add', entryDate: inWeek }, _sum: { amountIdr: true } }),
  ])
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = addDays(start, index)
    const log = logs.find((row) => fromDbDate(row.logDate) === date)
    const costs = expenses.find((row) => fromDbDate(row.expenseDate) === date)
    return {
      date,
      logged: log !== undefined,
      rides: log?.rides ?? 0,
      earningsIdr: log?.earningsIdr ?? 0,
      bikeCostsIdr: costs?._sum.amountIdr ?? 0,
    }
  })
  const sum = (key: 'rides' | 'earningsIdr' | 'bikeCostsIdr') => days.reduce((total, row) => total + row[key], 0)
  const rides = sum('rides')
  const earningsIdr = sum('earningsIdr')
  const bikeCostsIdr = sum('bikeCostsIdr')
  return {
    start,
    end,
    days,
    hasRecords: logs.length + expenses.length > 0,
    rides,
    earningsIdr,
    bikeCostsIdr,
    keptIdr: earningsIdr - bikeCostsIdr,
    setAsideIdr: added._sum.amountIdr ?? 0,
    /** Null when nothing was earned, as there is nothing to compare with. */
    costSharePercent: costSharePercent(bikeCostsIdr, earningsIdr),
  }
}
export type Week = Awaited<ReturnType<typeof getWeek>>

const BEST_DAY_WEEKS = 8

/** The weekday with the highest average earnings, from days that were logged at least twice. */
export async function getBestDay(db: Db, userId: string, today: IsoDate = todayInJakarta()) {
  const logs = await db.dailyLog.findMany({
    where: {
      userId,
      rides: { gt: 0 },
      logDate: { gt: toDbDate(addDays(today, -7 * BEST_DAY_WEEKS)), lte: toDbDate(today) },
    },
  })
  const byWeekday = Map.groupBy(logs, ({ logDate }) => logDate.getUTCDay())
  const averages = [...byWeekday.values()]
    .filter((rows) => rows.length >= 2)
    .map((rows) => ({
      /** Any date on that weekday, for writing its name. */
      example: fromDbDate(rows[0]!.logDate),
      averageIdr: Math.round(rows.reduce((total, row) => total + row.earningsIdr, 0) / rows.length / 1_000) * 1_000,
    }))
  // One weekday alone is not the best of anything.
  if (averages.length < 3) return null
  return averages.reduce((best, row) => (row.averageIdr > best.averageIdr ? row : best))
}

export async function getForecast(db: Db, userId: string, leftIdr: number, today: IsoDate = todayInJakarta()) {
  const from = addDays(today, 1 - PACE_DAYS)
  const recent = { gte: toDbDate(from), lte: toDbDate(today) }
  const [added, logs, first] = await Promise.all([
    db.savingsEntry.aggregate({ where: { userId, type: 'add', entryDate: recent }, _sum: { amountIdr: true } }),
    db.dailyLog.aggregate({ where: { userId, logDate: recent }, _sum: { rides: true } }),
    db.savingsEntry.findFirst({ where: { userId, type: 'add', entryDate: recent }, orderBy: { entryDate: 'asc' } }),
  ])
  if (!first) return null
  // A new driver's pace counts from their first saving, not from before they started.
  const earlier = await db.savingsEntry.findFirst({
    where: { userId, entryDate: { lt: recent.gte } },
    select: { id: true },
  })
  const start = earlier ? recent.gte : first.entryDate
  const days = Math.round((toDbDate(today).getTime() - start.getTime()) / 86_400_000) + 1
  return forecastGoal(leftIdr, { addedIdr: added._sum.amountIdr ?? 0, rides: logs._sum.rides ?? 0, days }, today)
}
