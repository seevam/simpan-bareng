import type { PrismaClient } from '@/generated/prisma/client'
import { hasConsented } from '@/lib/consent'
import { addDays, toDbDate, todayInJakarta, type IsoDate } from '@/lib/dates'
import type { PushInput } from '@/lib/push'
import type { ServiceItem } from '@/lib/service'
import { getBike } from './bike'

const MAX_BROWSERS = 5
/** Someone who stopped logging this long ago is left alone. */
const QUIET_AFTER_DAYS = 14
const SERVICE_EVERY_DAYS = 7
const AT_ONCE = 20

export type Reminder = { kind: 'log' } | { kind: 'service'; item: ServiceItem }
/** Returns false when the browser no longer accepts notifications. */
export type SendPush = (to: PushInput, language: 'id' | 'en', reminder: Reminder) => Promise<boolean>

export async function savePush(db: PrismaClient, userId: string, input: PushInput) {
  // The same browser may now belong to someone else who signed in on this phone.
  await db.pushSubscription.upsert({
    where: { endpoint: input.endpoint },
    create: { userId, ...input },
    update: { userId, ...input },
  })
  const old = await db.pushSubscription.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    skip: MAX_BROWSERS,
    select: { id: true },
  })
  if (old.length > 0) await db.pushSubscription.deleteMany({ where: { id: { in: old.map(({ id }) => id) } } })
}

export async function deletePush(db: PrismaClient, userId: string, endpoint: string) {
  await db.pushSubscription.deleteMany({ where: { userId, endpoint } })
}

/** At most one notification a day: log today, or else a service that is due, once a week. */
async function chooseReminder(
  db: PrismaClient,
  userId: string,
  lastServiceOn: Date | null,
  today: IsoDate,
): Promise<Reminder | null> {
  const user = await db.user.findUniqueOrThrow({
    where: { id: userId },
    include: { settings: true, dailyLogs: { orderBy: { logDate: 'desc' }, take: 1 } },
  })
  if (!user.settings || !hasConsented(user)) return null
  const lastLog = user.dailyLogs[0]?.logDate
  if ((lastLog ?? user.createdAt) < toDbDate(addDays(today, -QUIET_AFTER_DAYS))) return null
  if (!lastLog || lastLog < toDbDate(today)) return { kind: 'log' }
  if (lastServiceOn && lastServiceOn > toDbDate(addDays(today, -SERVICE_EVERY_DAYS))) return null
  const { services } = await getBike(db, userId, user.settings, today)
  const due = services.find(({ state }) => state === 'due' || state === 'soon')
  return due ? { kind: 'service', item: due.item } : null
}

export async function sendReminders(db: PrismaClient, send: SendPush, today: IsoDate = todayInJakarta()) {
  const day = toDbDate(today)
  const notYetToday = { OR: [{ lastSentOn: null }, { lastSentOn: { lt: day } }] }
  const waiting = await db.pushSubscription.findMany({
    where: notYetToday,
    include: { user: { select: { language: true } } },
  })
  const result = { sent: 0, failed: 0, removed: 0 }

  async function handle({ id, userId, lastServiceOn, user, endpoint, p256dh, auth }: (typeof waiting)[number]) {
    const reminder = await chooseReminder(db, userId, lastServiceOn, today)
    if (!reminder) return
    // Claimed first, so two overlapping runs never notify a driver twice.
    const { count } = await db.pushSubscription.updateMany({
      where: { id, ...notYetToday },
      data: { lastSentOn: day, ...(reminder.kind === 'service' && { lastServiceOn: day }) },
    })
    if (count === 0) return
    if (await send({ endpoint, p256dh, auth }, user.language, reminder)) {
      result.sent++
    } else {
      await db.pushSubscription.deleteMany({ where: { id } })
      result.removed++
    }
  }

  for (let start = 0; start < waiting.length; start += AT_ONCE) {
    const outcomes = await Promise.allSettled(waiting.slice(start, start + AT_ONCE).map(handle))
    for (const outcome of outcomes) {
      if (outcome.status === 'fulfilled') continue
      result.failed++
      console.error('Reminder failed', outcome.reason)
    }
  }
  return result
}
