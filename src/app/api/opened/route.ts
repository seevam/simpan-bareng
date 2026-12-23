import { getDb } from '@/lib/db'
import { withConsent } from '@/server/api'
import { recordOpened } from '@/server/usage'

export function POST() {
  return withConsent(async (user) => {
    await recordOpened(getDb(), user.id)
    return Response.json({ ok: true })
  })
}
