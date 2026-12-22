import 'server-only'
import { clerkClient } from '@clerk/nextjs/server'
import { isClerkAPIResponseError } from '@clerk/nextjs/errors'
import { getDb } from '@/lib/db'
import { deleteUser, syncUser } from './users'

function isNotFound(error: unknown) {
  return isClerkAPIResponseError(error) && error.status === 404
}

/**
 * Makes our row match what Clerk says now, and returns it (null if Clerk no longer has the user).
 * Asking Clerk, not trusting the event or session, means a late webhook or a session
 * that has not expired yet cannot bring back a deleted account.
 */
export async function syncFromClerk(clerkId: string) {
  const client = await clerkClient()
  let name: string | null
  try {
    name = (await client.users.getUser(clerkId)).fullName
  } catch (error) {
    if (!isNotFound(error)) throw error
    await deleteUser(getDb(), clerkId)
    return null
  }
  return syncUser(getDb(), clerkId, name)
}

/**
 * Clerk goes first: if our own delete then fails, the driver can retry and Clerk's
 * user.deleted webhook also removes the row. The other order could leave a working sign-in.
 */
export async function deleteAccount(clerkId: string) {
  const client = await clerkClient()
  try {
    await client.users.deleteUser(clerkId)
  } catch (error) {
    if (!isNotFound(error)) throw error
  }
  await deleteUser(getDb(), clerkId)
}
