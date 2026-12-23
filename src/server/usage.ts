import type { PrismaClient } from '@/generated/prisma/client'
import { addDays, TIME_ZONE, todayInJakarta, weekOf, type IsoDate } from '@/lib/dates'
import type { FeedbackInput } from '@/lib/feedback'
import { isUniqueViolation } from './users'

/** Returns false if the id belongs to another driver. */
export async function saveFeedback(db: PrismaClient, userId: string, { id, ...values }: FeedbackInput) {
  const update = async () => (await db.feedback.updateMany({ where: { id, userId }, data: values })).count === 1
  if (await update()) return true
  try {
    await db.$transaction([
      db.feedback.create({ data: { id, userId, ...values } }),
      db.event.create({ data: { userId, name: 'feedback_sent' } }),
    ])
    return true
  } catch (error) {
    // A retry overlapped the first send, or the id is someone else's.
    if (isUniqueViolation(error)) return update()
    throw error
  }
}

/** Counts a driver once per Jakarta day, however often they open the app. */
export async function recordOpened(db: PrismaClient, userId: string) {
  const startOfDay = new Date(`${todayInJakarta()}T00:00:00+07:00`)
  const already = await db.event.findFirst({
    where: { userId, name: 'app_opened', createdAt: { gte: startOfDay } },
    select: { id: true },
  })
  if (!already) await db.event.create({ data: { userId, name: 'app_opened' } })
}

export const WEEKS_SHOWN = 8

/**
 * The usage numbers. Only drivers who finished setup count; admins and test accounts never do.
 * A driver is active on the days they have a log or an expense for. Days before they signed up
 * are left out, because drivers can fill in the past.
 */
export async function getMetrics(db: PrismaClient, today: IsoDate = todayInJakarta()) {
  const thisWeek = weekOf(today).start
  const firstWeek = addDays(thisWeek, -7 * (WEEKS_SHOWN - 1))

  const [totals, weeks, returns] = await Promise.all([
    db.$queryRaw<{ registered: number; savedIdr: number; repairs: number; repairsCovered: number }[]>`
      WITH drivers AS (
        SELECT u.id FROM users u JOIN driver_settings s ON s.user_id = u.id
        WHERE u.role = 'driver' AND NOT u.is_test
      )
      SELECT
        (SELECT count(*) FROM drivers)::int AS "registered",
        (SELECT coalesce(sum(amount_idr), 0) FROM savings_entries
          WHERE type = 'add' AND user_id IN (SELECT id FROM drivers))::float8 AS "savedIdr",
        (SELECT count(*) FROM expenses
          WHERE category = 'repair' AND user_id IN (SELECT id FROM drivers))::int AS "repairs",
        (SELECT count(*) FROM expenses e JOIN savings_entries s ON s.expense_id = e.id
          WHERE e.category = 'repair' AND e.user_id IN (SELECT id FROM drivers))::int AS "repairsCovered"
    `,
    db.$queryRaw<{ start: string; active: number; daysLogged: number }[]>`
      WITH drivers AS (
        SELECT u.id, (u.created_at AT TIME ZONE ${TIME_ZONE})::date AS joined
        FROM users u JOIN driver_settings s ON s.user_id = u.id
        WHERE u.role = 'driver' AND NOT u.is_test
      ), activity AS (
        SELECT user_id, log_date AS day, true AS is_log FROM daily_logs
        UNION ALL
        SELECT user_id, expense_date, false FROM expenses
      )
      SELECT
        (a.day - (extract(isodow FROM a.day)::int - 1))::text AS "start",
        count(DISTINCT d.id)::int AS "active",
        (count(*) FILTER (WHERE a.is_log))::int AS "daysLogged"
      FROM activity a JOIN drivers d ON d.id = a.user_id AND a.day >= d.joined
      WHERE a.day >= ${firstWeek}::date AND a.day <= ${today}::date
      GROUP BY 1
    `,
    db.$queryRaw<{ eligible: number; returned: number }[]>`
      WITH drivers AS (
        SELECT u.id, (u.created_at AT TIME ZONE ${TIME_ZONE})::date AS joined
        FROM users u JOIN driver_settings s ON s.user_id = u.id
        WHERE u.role = 'driver' AND NOT u.is_test
      ), activity AS (
        SELECT user_id, log_date AS day FROM daily_logs
        UNION ALL
        SELECT user_id, expense_date FROM expenses
      )
      SELECT
        count(*)::int AS "eligible",
        (count(*) FILTER (WHERE EXISTS (
          SELECT 1 FROM activity a WHERE a.user_id = d.id AND a.day BETWEEN d.joined + 7 AND d.joined + 13
        )))::int AS "returned"
      FROM drivers d
      -- Their days 7 to 13 must be over, or newer drivers would drag the rate down.
      WHERE d.joined + 13 < ${today}::date
    `,
  ])

  const byWeek = new Map(weeks.map((week) => [week.start, week]))
  return {
    ...totals[0]!,
    /** Newest first. The first week is still running. */
    weeks: Array.from({ length: WEEKS_SHOWN }, (_, ago) => {
      const start = addDays(thisWeek, -7 * ago)
      const { active, daysLogged } = byWeek.get(start) ?? { active: 0, daysLogged: 0 }
      return {
        start,
        end: addDays(start, 6),
        activeDrivers: active,
        averageDaysLogged: active > 0 ? Math.round((daysLogged / active) * 10) / 10 : null,
      }
    }),
    week2: returns[0]!,
  }
}
