import { auth } from '@clerk/nextjs/server'
import { apiError } from '@/server/api'
import { deleteAccount } from '@/server/clerk'

export async function DELETE() {
  // Not withUser: a retry after the row is already gone must still finish and answer ok.
  const { userId: clerkId } = await auth()
  if (!clerkId) return apiError(401, 'signed_out')
  await deleteAccount(clerkId)
  return Response.json({ ok: true })
}
