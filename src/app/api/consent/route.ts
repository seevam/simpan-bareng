import { getDb } from '@/lib/db'
import { withUser } from '@/server/api'
import { recordConsent } from '@/server/users'

export function POST() {
  return withUser(async (user) => {
    await recordConsent(getDb(), user.id)
    return Response.json({ ok: true })
  })
}
