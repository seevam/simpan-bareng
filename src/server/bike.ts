import type { DriverSettings, Prisma } from '@/generated/prisma/client'
import { fromDbDate, toDbDate, todayInJakarta, type IsoDate } from '@/lib/dates'
import {
  byUrgency,
  defaultIntervalKm,
  itemsFor,
  learnKmPerRideTenths,
  serviceStatus,
  type ServiceItem,
  type ServicePlanInput,
} from '@/lib/service'

type Db = Prisma.TransactionClient

async function ridesBetween(db: Db, userId: string, after: Date, upTo: Date) {
  const { _sum } = await db.dailyLog.aggregate({
    where: { userId, logDate: { gt: after, lte: upTo } },
    _sum: { rides: true },
  })
  return _sum.rides ?? 0
}

/** The odometer on a day: the last reading, plus or minus the rides logged in between. */
async function kmOn(db: Db, userId: string, settings: DriverSettings, day: Date) {
  const { odometerKm, odometerDate, kmPerRideTenths } = settings
  const later = day >= odometerDate
  const rides = later
    ? await ridesBetween(db, userId, odometerDate, day)
    : await ridesBetween(db, userId, day, odometerDate)
  const km = Math.round((rides * kmPerRideTenths) / 10)
  return Math.max(0, later ? odometerKm + km : odometerKm - km)
}

/** What to store for a new reading. The same number again changes nothing. */
export async function newReading(db: Db, userId: string, odometerKm: number, today: IsoDate = todayInJakarta()) {
  const old = await db.driverSettings.findUniqueOrThrow({ where: { userId } })
  if (old.odometerKm === odometerKm) return {}
  const odometerDate = toDbDate(today)
  const rides = await ridesBetween(db, userId, old.odometerDate, odometerDate)
  return {
    odometerKm,
    odometerDate,
    kmPerRideTenths: learnKmPerRideTenths(old.kmPerRideTenths, odometerKm - old.odometerKm, rides),
  }
}

export function getCurrentKm(db: Db, userId: string, settings: DriverSettings, today: IsoDate = todayInJakarta()) {
  return kmOn(db, userId, settings, toDbDate(today))
}

/** The bike's estimated distance and how far each service is away, most urgent first. */
export async function getBike(db: Db, userId: string, settings: DriverSettings, today: IsoDate = todayInJakarta()) {
  const [currentKm, plans, expenses] = await Promise.all([
    getCurrentKm(db, userId, settings, today),
    db.servicePlan.findMany({ where: { userId } }),
    db.expense.findMany({
      where: { userId, serviceItem: { not: null } },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
      distinct: ['serviceItem'],
    }),
  ])
  const services = await Promise.all(
    itemsFor(settings.bikeType).map(async (item) => {
      const plan = plans.find((row) => row.item === item)
      const expense = expenses.find((row) => row.serviceItem === item)
      const expenseKm = expense && (expense.odometerKm ?? (await kmOn(db, userId, settings, expense.expenseDate)))
      const known = [plan?.doneKm, expenseKm].filter((km) => km !== null && km !== undefined)
      const doneKm = known.length > 0 ? Math.max(...known) : null
      return serviceStatus(item, plan?.intervalKm ?? defaultIntervalKm[item], doneKm, currentKm)
    }),
  )
  return { currentKm, readOn: fromDbDate(settings.odometerDate), services: services.sort(byUrgency) }
}

export async function saveServicePlan(db: Db, userId: string, item: ServiceItem, input: ServicePlanInput) {
  await db.servicePlan.upsert({
    where: { userId_item: { userId, item } },
    create: { userId, item, ...input },
    update: input,
  })
}

const PRICE_DAYS = 180
export const PRICE_MIN_DRIVERS = 5

/**
 * What drivers usually pay per service: the middle half of each driver's latest price. Hidden until
 * enough drivers recorded one, so nobody's own price can be read from it.
 */
export async function getPrices(db: Db, today: IsoDate = todayInJakarta()) {
  const rows = await db.$queryRaw<{ item: ServiceItem; drivers: number; low: number; high: number }[]>`
    WITH latest AS (
      SELECT DISTINCT ON (e.user_id, e.service_item) e.service_item AS item, e.amount_idr
      FROM expenses e JOIN users u ON u.id = e.user_id
      WHERE e.service_item IS NOT NULL AND u.role = 'driver' AND NOT u.is_test
        AND e.expense_date > ${today}::date - ${PRICE_DAYS}::int
      ORDER BY e.user_id, e.service_item, e.expense_date DESC, e.created_at DESC
    )
    SELECT item::text AS item, count(*)::int AS drivers,
      (round(percentile_cont(0.25) WITHIN GROUP (ORDER BY amount_idr) / 1000) * 1000)::float8 AS low,
      (round(percentile_cont(0.75) WITHIN GROUP (ORDER BY amount_idr) / 1000) * 1000)::float8 AS high
    FROM latest GROUP BY item HAVING count(*) >= ${PRICE_MIN_DRIVERS}::int
  `
  return new Map(rows.map(({ item, ...price }) => [item, price]))
}
