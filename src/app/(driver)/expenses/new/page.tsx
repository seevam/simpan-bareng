import { getTranslations } from 'next-intl/server'
import { ExpenseForm } from '@/components/expense-form'
import { Screen } from '@/components/screen'
import { canRecordFor, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { expenseCategories } from '@/lib/expenses'
import { itemsFor } from '@/lib/service'
import { getPrices } from '@/server/bike'
import { getBalance } from '@/server/savings'
import { requireDriver } from '@/server/session'

type Query = { category?: string | string[]; item?: string | string[]; date?: string | string[] }

export default async function NewExpensePage({ searchParams }: { searchParams: Promise<Query> }) {
  const { id: userId, settings } = await requireDriver()
  const { category, item, date } = await searchParams
  const today = todayInJakarta()
  const serviceItem = itemsFor(settings.bikeType).find((known) => known === item)
  const db = getDb()
  const [availableIdr, prices] = await Promise.all([getBalance(db, userId), getPrices(db)])
  const t = await getTranslations('Expenses')
  return (
    <Screen nav title={t('add')}>
      <ExpenseForm
        key={today}
        today={today}
        availableIdr={availableIdr}
        bikeType={settings.bikeType}
        prices={Object.fromEntries(prices)}
        start={{
          category: serviceItem ? 'routine_service' : expenseCategories.find((known) => known === category),
          serviceItem,
          expenseDate: canRecordFor(date, today) ? date : undefined,
        }}
      />
    </Screen>
  )
}
