import type { PrismaClient } from '@/generated/prisma/client'
import { toDbDate, todayInJakarta, weekOf, type IsoDate } from '@/lib/dates'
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
  const [balanceIdr, logs, expenses, todaysLog, anyLog] = await Promise.all([
    getBalance(db, userId),
    db.dailyLog.aggregate({ where: { userId, logDate: inWeek }, _sum: { earningsIdr: true, rides: true }, _count: true }),
    db.expense.aggregate({ where: { userId, expenseDate: inWeek }, _sum: { amountIdr: true }, _count: true }),
    db.dailyLog.findUnique({ where: { userId_logDate: { userId, logDate: toDbDate(today) } }, select: { id: true } }),
    db.dailyLog.findFirst({ where: { userId }, select: { id: true } }),
  ])
  const earningsIdr = logs._sum.earningsIdr ?? 0
  const bikeCostsIdr = expenses._sum.amountIdr ?? 0
  return {
    balanceIdr,
    goalIdr,
    goalPercent: goalPercent(balanceIdr, goalIdr),
    hasLogged: anyLog !== null,
    loggedToday: todaysLog !== null,
    week: {
      ...week,
      hasRecords: logs._count + expenses._count > 0,
      rides: logs._sum.rides ?? 0,
      earningsIdr,
      bikeCostsIdr,
      /** Null when nothing was earned, as there is nothing to compare with. */
      costSharePercent: costSharePercent(bikeCostsIdr, earningsIdr),
    },
  }
}
