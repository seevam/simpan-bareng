import { getDb } from '@/lib/db'
import { isUuid } from '@/lib/savings'
import { answerSavings, apiError, withConsent } from '@/server/api'
import { deleteManualEntry } from '@/server/savings'

export function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withConsent(async (user) => {
    const { id } = await params
    if (!isUuid(id)) return apiError(404, 'not_found')
    return answerSavings(() => deleteManualEntry(getDb(), user.id, id))
  })
}
