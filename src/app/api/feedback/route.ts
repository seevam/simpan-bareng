import { getDb } from '@/lib/db'
import { checkFeedback } from '@/lib/feedback'
import { apiError, withConsent } from '@/server/api'
import { saveFeedback } from '@/server/usage'

export function POST(request: Request) {
  return withConsent(async (user) => {
    const checked = checkFeedback(await request.json().catch(() => null))
    if (!checked.ok) return apiError(400, 'invalid', { fields: checked.fields })
    const saved = await saveFeedback(getDb(), user.id, checked.data)
    return saved ? Response.json({ ok: true }) : apiError(404, 'not_found')
  })
}
