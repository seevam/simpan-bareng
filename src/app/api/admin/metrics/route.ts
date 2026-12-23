import { getDb } from '@/lib/db'
import { apiError, withUser } from '@/server/api'
import { getMetrics } from '@/server/usage'

export function GET() {
  return withUser(async (user) =>
    user.role === 'admin' ? Response.json(await getMetrics(getDb())) : apiError(403, 'admin_only'),
  )
}
