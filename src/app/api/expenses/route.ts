import { addMonths, fromDbDate, isMonth, monthOf, toDbDate, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { checkExpense } from '@/lib/expenses'
import { answerSavings, apiError, withConsent, withUser } from '@/server/api'
import { saveExpense } from '@/server/expenses'

/** One month of expenses: ?month=YYYY-MM, or this month. */
export function GET(request: Request) {
  return withUser(async (user) => {
    const month = new URL(request.url).searchParams.get('month') ?? monthOf(todayInJakarta())
    if (!isMonth(month)) return apiError(400, 'invalid', { fields: ['month'] })
    const expenses = await getDb().expense.findMany({
      where: {
        userId: user.id,
        expenseDate: { gte: toDbDate(`${month}-01`), lt: toDbDate(`${addMonths(month, 1)}-01`) },
      },
      orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
      include: { savingsEntry: true },
    })
    return Response.json({
      month,
      totalIdr: expenses.reduce((sum, { amountIdr }) => sum + amountIdr, 0),
      expenses: expenses.map((expense) => ({
        id: expense.id,
        category: expense.category,
        amountIdr: expense.amountIdr,
        expenseDate: fromDbDate(expense.expenseDate),
        fromFundIdr: expense.savingsEntry?.amountIdr ?? 0,
        repairType: expense.repairType,
        shopName: expense.shopName,
        odometerKm: expense.odometerKm,
        note: expense.note,
      })),
    })
  })
}

export function POST(request: Request) {
  return withConsent(async (user) => {
    const checked = checkExpense(await request.json().catch(() => null))
    if (!checked.ok) return apiError(400, 'invalid', { fields: checked.fields })
    return answerSavings(() => saveExpense(getDb(), user.id, checked.data, { mustExist: false }))
  })
}
