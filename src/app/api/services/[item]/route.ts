import { getDb } from '@/lib/db'
import { checkServicePlan, serviceItems } from '@/lib/service'
import { apiError, withDriver } from '@/server/api'
import { getCurrentKm, saveServicePlan } from '@/server/bike'

export function PUT(request: Request, { params }: { params: Promise<{ item: string }> }) {
  return withDriver(async ({ id: userId, settings }) => {
    const asked = (await params).item
    const item = serviceItems.find((known) => known === asked)
    if (!item) return apiError(404, 'not_found')
    const db = getDb()
    const checked = checkServicePlan(await request.json().catch(() => null), await getCurrentKm(db, userId, settings))
    if (!checked.ok) return apiError(400, 'invalid', { fields: checked.fields })
    await saveServicePlan(db, userId, item, checked.data)
    return Response.json({ ok: true })
  })
}
