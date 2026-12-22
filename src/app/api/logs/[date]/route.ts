import { canLogFor } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { checkDailyLog } from '@/lib/savings'
import { answerSavings, apiError, withConsent } from '@/server/api'
import { saveDailyLog } from '@/server/savings'

export function PUT(request: Request, { params }: { params: Promise<{ date: string }> }) {
  return withConsent(async (user) => {
    const { date } = await params
    if (!canLogFor(date)) return apiError(400, 'invalid', { fields: ['date'] })
    const checked = checkDailyLog(await request.json().catch(() => null))
    if (!checked.ok) return apiError(400, 'invalid', { fields: checked.fields })
    return answerSavings(() => saveDailyLog(getDb(), user.id, date, checked.data))
  })
}
