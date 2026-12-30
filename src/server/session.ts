import 'server-only'
import { cache } from 'react'
import { auth } from '@clerk/nextjs/server'
import { notFound, redirect } from 'next/navigation'
import { hasConsented } from '@/lib/consent'
import { getDb } from '@/lib/db'
import { syncFromClerk } from './clerk'

/** The signed-in user with their settings, or null. Creates the row if the webhook is late. */
export const getUser = cache(async () => {
  const { userId: clerkId } = await auth()
  if (!clerkId) return null
  const find = () => getDb().user.findUnique({ where: { clerkId }, include: { settings: true } })
  const user = await find()
  if (user) return user
  return (await syncFromClerk(clerkId)) ? find() : null
})

/** For pages: signed in, or sent to sign in. */
export async function requireUser() {
  return (await getUser()) ?? redirect('/sign-in')
}

/** For pages: signed in, consented and set up, or sent to the step that is missing. */
export async function requireDriver() {
  const user = await requireUser()
  if (!hasConsented(user) || !user.settings) redirect('/setup')
  return { ...user, settings: user.settings }
}

/** For the admin page. Anyone else gets "not found", so the page does not reveal itself. */
export async function requireAdmin() {
  const user = await requireUser()
  if (user.role !== 'admin') notFound()
  return user
}
