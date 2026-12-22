import { verifyWebhook } from '@clerk/nextjs/webhooks'
import type { NextRequest } from 'next/server'
import { getDb } from '@/lib/db'
import { apiError } from '@/server/api'
import { syncFromClerk } from '@/server/clerk'
import { deleteUser } from '@/server/users'

export async function POST(request: NextRequest) {
  let event
  try {
    event = await verifyWebhook(request)
  } catch {
    return apiError(400, 'invalid_signature')
  }
  // Any error past this point answers 500, and Clerk sends the event again.
  if (event.type === 'user.created' || event.type === 'user.updated') {
    await syncFromClerk(event.data.id)
  } else if (event.type === 'user.deleted' && event.data.id) {
    await deleteUser(getDb(), event.data.id)
  }
  return Response.json({ ok: true })
}
