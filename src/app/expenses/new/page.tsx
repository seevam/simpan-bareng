import { getTranslations } from 'next-intl/server'
import { ExpenseForm } from '@/components/expense-form'
import { Screen } from '@/components/screen'
import { todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { getBalance } from '@/server/savings'
import { requireDriver } from '@/server/session'

export default async function NewExpensePage() {
  const { id: userId } = await requireDriver()
  const today = todayInJakarta()
  const t = await getTranslations('Expenses')
  return (
    <Screen nav>
      <h1 className="text-2xl font-extrabold text-forest">{t('add')}</h1>
      <ExpenseForm key={today} today={today} availableIdr={await getBalance(getDb(), userId)} />
    </Screen>
  )
}
