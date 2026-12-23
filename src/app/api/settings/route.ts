import { isLocale } from '@/i18n/config'
import { getDb } from '@/lib/db'
import { checkSettings } from '@/lib/settings'
import { apiError, withConsent, withUser } from '@/server/api'
import { saveSettings } from '@/server/users'

export function GET() {
  return withUser(async ({ language, settings }) =>
    Response.json({
      language,
      settings: settings && {
        bikeModel: settings.bikeModel,
        bikeType: settings.bikeType,
        odometerKm: settings.odometerKm,
        goalIdr: settings.goalIdr,
        perRideIdr: settings.perRideIdr,
      },
    }),
  )
}

export function PUT(request: Request) {
  return withConsent(async (user) => {
    const body = await request.json().catch(() => null)
    const checked = checkSettings(body)
    if (!checked.ok) return apiError(400, 'invalid', { fields: checked.fields })
    const language = isLocale(body.language) ? body.language : user.language
    await saveSettings(getDb(), user.id, language, checked.data)
    return Response.json({ ok: true })
  })
}
