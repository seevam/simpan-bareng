import { asRecord, isUuid } from '@/lib/check'
import { getDb } from '@/lib/db'
import { checkExpense } from '@/lib/expenses'
import { answerSavings, apiError, withConsent } from '@/server/api'
import { deleteExpense, saveExpense } from '@/server/expenses'

type Context = { params: Promise<{ id: string }> }

/** Takes the whole expense, as the form sends it, not only the changed fields. */
export function PATCH(request: Request, { params }: Context) {
  return withConsent(async (user) => {
    const { id } = await params
    if (!isUuid(id)) return apiError(404, 'not_found')
    const checked = checkExpense({ ...asRecord(await request.json().catch(() => null)), id })
    if (!checked.ok) return apiError(400, 'invalid', { fields: checked.fields })
    return answerSavings(() => saveExpense(getDb(), user.id, checked.data, { mustExist: true }))
  })
}

export function DELETE(_request: Request, { params }: Context) {
  return withConsent(async (user) => {
    const { id } = await params
    if (!isUuid(id)) return apiError(404, 'not_found')
    return answerSavings(() => deleteExpense(getDb(), user.id, id))
  })
}
