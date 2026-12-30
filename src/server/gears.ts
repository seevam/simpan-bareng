import type { Prisma } from '@/generated/prisma/client'
import { fromDbDate, toDbDate, todayInJakarta, type IsoDate } from '@/lib/dates'
import { DAILY_GEARS } from '@/lib/gears'

type Tx = Prisma.TransactionClient

/** Gives today's Gears unless the driver already has them. Returns how many were added. */
export async function awardDailyGears(tx: Tx, userId: string, today: IsoDate = todayInJakarta()): Promise<number> {
  const { count } = await tx.gearAward.createMany({
    data: [{ userId, amount: DAILY_GEARS, reason: 'daily_log', awardedOn: toDbDate(today) }],
    skipDuplicates: true,
  })
  return count * DAILY_GEARS
}

/** The balance is always added up from the awards and never stored. */
export async function getGears(db: Tx, userId: string, today: IsoDate = todayInJakarta()) {
  const { _sum, _max } = await db.gearAward.aggregate({
    where: { userId },
    _sum: { amount: true },
    _max: { awardedOn: true },
  })
  return { total: _sum.amount ?? 0, earnedToday: _max.awardedOn !== null && fromDbDate(_max.awardedOn) === today }
}
