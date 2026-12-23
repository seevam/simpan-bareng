import { Prisma, type PrismaClient } from '@/generated/prisma/client'
import type { Locale } from '@/i18n/config'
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

/** Keeps the first consent time if the driver taps twice. */
export async function recordConsent(db: PrismaClient, userId: string) {
  await db.user.updateMany({ where: { id: userId, consentedAt: null }, data: { consentedAt: new Date() } })
}

export async function saveSettings(
  db: PrismaClient,
  userId: string,
  language: Locale,
  settings: SettingsInput,
) {
  const update = () =>
    db.$transaction([
      db.user.update({ where: { id: userId }, data: { language } }),
      db.driverSettings.update({ where: { userId }, data: settings }),
    ])

  if (await db.driverSettings.findUnique({ where: { userId } })) {
    await update()
    return
  }
  try {
    await db.$transaction([
      db.driverSettings.create({ data: { ...settings, userId } }),
      db.user.update({ where: { id: userId }, data: { language } }),
      db.event.create({ data: { userId, name: 'setup_completed' } }),
    ])
  } catch (error) {
    // A retry overlapped the first save, which went through.
    if (!isUniqueViolation(error)) throw error
    await update()
  }
}
