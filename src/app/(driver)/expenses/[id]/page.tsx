import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { DeleteRecord } from '@/components/delete-record'
import { ExpenseForm } from '@/components/expense-form'
import { Screen } from '@/components/screen'
import { isUuid } from '@/lib/check'
import { fromDbDate, monthOf, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { getPrices } from '@/server/bike'
import { getBalance } from '@/server/savings'
import { requireDriver } from '@/server/session'

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: userId, settings } = await requireDriver()
  const { id } = await params
  const db = getDb()
  const expense = isUuid(id)
    ? await db.expense.findFirst({ where: { id, userId }, include: { savingsEntry: true } })
    : null
  // Deleted, or another driver's.
  if (!expense) redirect('/expenses')

  const today = todayInJakarta()
  const expenseDate = fromDbDate(expense.expenseDate)
  const fromFundIdr = expense.savingsEntry?.amountIdr ?? 0
  const t = await getTranslations('Expenses')
  return (
    <Screen nav title={t('edit')}>
      <ExpenseForm
        key={today}
        today={today}
        availableIdr={(await getBalance(db, userId)) + fromFundIdr}
        bikeType={settings.bikeType}
        prices={Object.fromEntries(await getPrices(db))}
        saved={{
          id: expense.id,
          category: expense.category,
          amountIdr: expense.amountIdr,
          expenseDate,
          fromFundIdr,
          serviceItem: expense.serviceItem,
          repairType: expense.repairType,
          shopName: expense.shopName,
          odometerKm: expense.odometerKm,
          note: expense.note,
        }}
      />
      <DeleteRecord
        path={`/api/expenses/${id}`}
        question={fromFundIdr > 0 ? t('confirmDeleteWithFund') : t('confirmDelete')}
        next={`/expenses?month=${monthOf(expenseDate)}`}
      />
    </Screen>
  )
}
