import { fromDbDate } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { checkSavingsEntry } from '@/lib/savings'
import { answerSavings, apiError, withConsent, withUser } from '@/server/api'
import { getBalance, saveManualEntry } from '@/server/savings'

export function GET() {
  return withUser(async (user) => {
    const db = getDb()
    const [balanceIdr, entries] = await Promise.all([
      getBalance(db, user.id),
      db.savingsEntry.findMany({
        where: { userId: user.id },
        orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
        select: { id: true, entryDate: true, type: true, amountIdr: true, dailyLogId: true, expenseId: true },
      }),
    ])
    return Response.json({
      balanceIdr,
      entries: entries.map((entry) => ({ ...entry, entryDate: fromDbDate(entry.entryDate) })),
    })
  })
}

export function POST(request: Request) {
  return withConsent(async (user) => {
    const checked = checkSavingsEntry(await request.json().catch(() => null))
    if (!checked.ok) return apiError(400, 'invalid', { fields: checked.fields })
    return answerSavings(() => saveManualEntry(getDb(), user.id, checked.data))
  })
}
