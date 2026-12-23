import { getDb } from '@/lib/db'
import { apiError, withConsent } from '@/server/api'
import { getDashboard } from '@/server/dashboard'

export function GET() {
  return withConsent(async (user) => {
    if (!user.settings) return apiError(409, 'setup_required')
    return Response.json(await getDashboard(getDb(), user.id, user.settings.goalIdr))
  })
}
