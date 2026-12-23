import type { PrismaClient } from '@/generated/prisma/client'
import { fromDbDate, toDbDate, todayInJakarta, weekOf, type IsoDate } from '@/lib/dates'
import { costSharePercent, goalPercent } from '@/lib/savings'
import { getBalance } from './savings'

/** Everything Home shows: the repair fund, and this Jakarta week's earnings against bike costs. */
export async function getDashboard(
  db: PrismaClient,
  userId: string,
  goalIdr: number,
  today: IsoDate = todayInJakarta(),
) {
  const week = weekOf(today)
  const inWeek = { gte: toDbDate(week.start), lte: toDbDate(week.end) }
  const [balanceIdr, logs, expenses, anyLog] = await Promise.all([
    getBalance(db, userId),
    db.dailyLog.findMany({ where: { userId, logDate: inWeek }, select: { logDate: true, earningsIdr: true, rides: true } }),
    db.expense.aggregate({ where: { userId, expenseDate: inWeek }, _sum: { amountIdr: true }, _count: true }),
    db.dailyLog.findFirst({ where: { userId }, select: { id: true } }),
  ])
  const earningsIdr = logs.reduce((sum, log) => sum + log.earningsIdr, 0)
  const loggedDays = logs.map((log) => fromDbDate(log.logDate))
  const bikeCostsIdr = expenses._sum.amountIdr ?? 0
  return {
    balanceIdr,
    goalIdr,
    goalPercent: goalPercent(balanceIdr, goalIdr),
    hasLogged: anyLog !== null,
    loggedToday: loggedDays.includes(today),
    week: {
      ...week,
      hasRecords: logs.length + expenses._count > 0,
      loggedDays,
      rides: logs.reduce((sum, log) => sum + log.rides, 0),
      earningsIdr,
      bikeCostsIdr,
      /** Null when nothing was earned, as there is nothing to compare with. */
      costSharePercent: costSharePercent(bikeCostsIdr, earningsIdr),
    },
  }
}
