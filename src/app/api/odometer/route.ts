import { getDb } from '@/lib/db'
import { checkOdometer } from '@/lib/service'
import { apiError, withDriver } from '@/server/api'
import { newReading } from '@/server/bike'

export function PUT(request: Request) {
  return withDriver(async ({ id: userId }) => {
    const odometerKm = checkOdometer(await request.json().catch(() => null))
    if (odometerKm === null) return apiError(400, 'invalid', { fields: ['odometerKm'] })
    await getDb().$transaction(async (tx) => {
      await tx.driverSettings.update({ where: { userId }, data: await newReading(tx, userId, odometerKm) })
    })
    return Response.json({ ok: true })
  })
}
