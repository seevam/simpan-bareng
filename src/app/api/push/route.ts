import { asRecord } from '@/lib/check'
import { getDb } from '@/lib/db'
import { checkPush } from '@/lib/push'
import { apiError, withDriver } from '@/server/api'
import { deletePush, savePush } from '@/server/reminders'

export function POST(request: Request) {
  return withDriver(async (user) => {
    const input = checkPush(await request.json().catch(() => null))
    if (!input) return apiError(400, 'invalid', { fields: ['endpoint'] })
    await savePush(getDb(), user.id, input)
    return Response.json({ ok: true })
  })
}

export function DELETE(request: Request) {
  return withDriver(async (user) => {
    const { endpoint } = asRecord(await request.json().catch(() => null))
    if (typeof endpoint !== 'string') return apiError(400, 'invalid', { fields: ['endpoint'] })
    await deletePush(getDb(), user.id, endpoint)
    return Response.json({ ok: true })
  })
}
