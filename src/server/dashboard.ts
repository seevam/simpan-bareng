import type { PrismaClient } from '@/generated/prisma/client'
import { todayInJakarta, type IsoDate } from '@/lib/dates'
import { goalPercent } from '@/lib/savings'
import { getWeek } from './report'
import { getBalance } from './savings'

/** The repair fund, and this Jakarta week's earnings against bike costs. */
export async function getDashboard(
  db: PrismaClient,
  userId: string,
  goalIdr: number,
  today: IsoDate = todayInJakarta(),
) {
  const [balanceIdr, week, anyLog] = await Promise.all([
    getBalance(db, userId),
    getWeek(db, userId, today),
    db.dailyLog.findFirst({ where: { userId }, select: { id: true } }),
  ])
  return {
    balanceIdr,
    goalIdr,
    goalPercent: goalPercent(balanceIdr, goalIdr),
    hasLogged: anyLog !== null,
    loggedToday: week.days.some(({ date, logged }) => date === today && logged),
    week,
  }
}
