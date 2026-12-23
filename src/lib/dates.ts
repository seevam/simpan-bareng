/** A calendar day in Asia/Jakarta, written YYYY-MM-DD. These sort correctly as strings. */
export type IsoDate = string

export const TIME_ZONE = 'Asia/Jakarta'
/** Drivers can fill in today and this many days before it. */
export const LOG_BACKFILL_DAYS = 7
/** How far back a driver can date an expense, or money added or used by hand. */
export const RECORD_BACKFILL_DAYS = 365

const jakartaDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

export function todayInJakarta(now: Date = new Date()): IsoDate {
  return jakartaDay.format(now)
}

/** To a Postgres `date` value as Prisma expects it: midnight UTC of that day. */
export function toDbDate(day: IsoDate): Date {
  return new Date(`${day}T00:00:00.000Z`)
}

export function fromDbDate(date: Date): IsoDate {
  return date.toISOString().slice(0, 10)
}

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = toDbDate(value)
  // Rejects days that do not exist, such as 2026-02-30.
  return !Number.isNaN(date.getTime()) && fromDbDate(date) === value
}

export function addDays(day: IsoDate, days: number): IsoDate {
  const date = toDbDate(day)
  date.setUTCDate(date.getUTCDate() + days)
  return fromDbDate(date)
}

/** The Monday to Sunday week that contains `day`. Both ends are included. */
export function weekOf(day: IsoDate): { start: IsoDate; end: IsoDate } {
  const daysSinceMonday = (toDbDate(day).getUTCDay() + 6) % 7
  const start = addDays(day, -daysSinceMonday)
  return { start, end: addDays(start, 6) }
}

export function canLogFor(day: string, today: IsoDate = todayInJakarta()): boolean {
  return isIsoDate(day) && day <= today && day >= addDays(today, -LOG_BACKFILL_DAYS)
}

/** The days a driver can log, newest first. */
export function loggableDays(today: IsoDate = todayInJakarta()): IsoDate[] {
  return Array.from({ length: LOG_BACKFILL_DAYS + 1 }, (_, ago) => addDays(today, -ago))
}

export function canRecordFor(day: unknown, today: IsoDate = todayInJakarta()): day is IsoDate {
  return typeof day === 'string' && isIsoDate(day) && day <= today && day >= addDays(today, -RECORD_BACKFILL_DAYS)
}

/** A calendar month, written YYYY-MM. */
export function monthOf(day: IsoDate): string {
  return day.slice(0, 7)
}

export function isMonth(value: string): boolean {
  return /^2\d{3}-\d{2}$/.test(value) && isIsoDate(`${value}-01`)
}

export function addMonths(month: string, months: number): string {
  const date = toDbDate(`${month}-01`)
  date.setUTCMonth(date.getUTCMonth() + months)
  return monthOf(fromDbDate(date))
}
