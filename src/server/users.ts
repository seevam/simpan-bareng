import { newReading } from './bike'
import { Prisma, type PrismaClient } from '@/generated/prisma/client'
import type { Locale } from '@/i18n/config'
import { CONSENT_VERSION } from '@/lib/consent'
import { toDbDate, todayInJakarta } from '@/lib/dates'
import type { SettingsInput } from '@/lib/settings'

// These take the database as an argument so tests can run them against a test database.
// `userId` must always come from the signed-in session, never from a request body.

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'
}

/** Creates the user row, or refreshes the name if it is already there. */
export async function syncUser(db: PrismaClient, clerkId: string, name: string | null) {
  const existing = await db.user.findUnique({ where: { clerkId } })
  if (existing) {
    return existing.name === name ? existing : db.user.update({ where: { clerkId }, data: { name } })
  }
  try {
    return await db.user.create({ data: { clerkId, name, events: { create: { name: 'signup_completed' } } } })
  } catch (error) {
    // The webhook and the first signed-in request can arrive together; the other one won.
    if (isUniqueViolation(error)) return db.user.findUniqueOrThrow({ where: { clerkId } })
    throw error
  }
}

/** The database cascades this to everything the driver recorded. */
export async function deleteUser(db: PrismaClient, clerkId: string) {
  await db.user.deleteMany({ where: { clerkId } })
}

/** Keeps the time of the first tap if the driver taps twice. */
export async function recordConsent(db: PrismaClient, userId: string) {
  await db.user.updateMany({
    where: { id: userId, OR: [{ consentedAt: null }, { consentVersion: { lt: CONSENT_VERSION } }] },
    data: { consentedAt: new Date(), consentVersion: CONSENT_VERSION },
  })
}

export async function saveSettings(db: PrismaClient, userId: string, language: Locale, settings: SettingsInput) {
  const update = () =>
    db.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { language } })
      const { odometerKm, ...others } = settings
      await tx.driverSettings.update({
        where: { userId },
        data: { ...others, ...(await newReading(tx, userId, odometerKm)) },
      })
    })

  if (await db.driverSettings.findUnique({ where: { userId } })) {
    await update()
    return
  }
  try {
    await db.$transaction([
      db.driverSettings.create({ data: { ...settings, userId, odometerDate: toDbDate(todayInJakarta()) } }),
      db.user.update({ where: { id: userId }, data: { language } }),
      db.event.create({ data: { userId, name: 'setup_completed' } }),
    ])
  } catch (error) {
    // A retry overlapped the first save, which went through.
    if (!isUniqueViolation(error)) throw error
    await update()
  }
}
