import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { categoryIcons, IconBadge, serviceIcons } from '@/components/icons'
import { Screen } from '@/components/screen'
import { addMonths, isMonth, monthOf, toDbDate, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { formatIdr } from '@/lib/money'
import { requireDriver } from '@/server/session'

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  const { id: userId } = await requireDriver()
  const asked = (await searchParams).month
  const thisMonth = monthOf(todayInJakarta())
  const month = typeof asked === 'string' && isMonth(asked) && asked <= thisMonth ? asked : thisMonth
  const expenses = await getDb().expense.findMany({
    where: {
      userId,
      expenseDate: { gte: toDbDate(`${month}-01`), lt: toDbDate(`${addMonths(month, 1)}-01`) },
    },
    orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
    include: { savingsEntry: true },
  })
  const totalIdr = expenses.reduce((sum, { amountIdr }) => sum + amountIdr, 0)
  const fromFundIdr = expenses.reduce((sum, { savingsEntry }) => sum + (savingsEntry?.amountIdr ?? 0), 0)

  const t = await getTranslations('Expenses')
  const service = await getTranslations('Service')
  const format = await getFormatter()
  const arrow = 'flex size-12 items-center justify-center rounded-full bg-white/15'
  return (
    <Screen
      nav
      title={t('title')}
      hero={
        <div className="grid gap-2">
          <div className="flex items-center justify-between">
            <Link href={`/expenses?month=${addMonths(month, -1)}`} aria-label={t('previousMonth')} className={arrow}>
              <ChevronLeft />
            </Link>
            <h2 className="font-bold">
              {format.dateTime(toDbDate(`${month}-01`), { month: 'long', year: 'numeric' })}
            </h2>
            {month < thisMonth ? (
              <Link href={`/expenses?month=${addMonths(month, 1)}`} aria-label={t('nextMonth')} className={arrow}>
                <ChevronRight />
              </Link>
            ) : (
              <span className="size-12" />
            )}
          </div>
          <p className="text-sm font-semibold text-white/80">{t('total')}</p>
          <p className="text-4xl leading-tight font-extrabold">{formatIdr(totalIdr)}</p>
          {fromFundIdr > 0 && (
            <p className="text-sm font-semibold">{t('paidFromFund', { amount: formatIdr(fromFundIdr) })}</p>
          )}
        </div>
      }
    >
      <Link href="/expenses/new" className="btn btn-primary">
        <Plus className="size-5" />
        {t('add')}
      </Link>
      {expenses.length === 0 && <p className="text-muted">{t('empty')}</p>}
      <ul className="card divide-y divide-line py-0 empty:hidden">
        {expenses.map((expense) => (
          <li key={expense.id}>
            <Link href={`/expenses/${expense.id}`} className="flex items-center gap-3 py-3">
              <IconBadge
                icon={expense.serviceItem ? serviceIcons[expense.serviceItem] : categoryIcons[expense.category]}
              />
              <span className="grid min-w-0 flex-1 gap-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-semibold break-words">
                    {expense.repairType ?? (expense.serviceItem ? service(expense.serviceItem) : t(expense.category))}
                  </span>
                  <span className="font-bold whitespace-nowrap">{formatIdr(expense.amountIdr)}</span>
                </span>
                <span className="text-sm break-words text-muted">
                  {format.dateTime(expense.expenseDate, { dateStyle: 'medium' })}
                  {expense.shopName && `, ${expense.shopName}`}
                </span>
                {expense.savingsEntry && (
                  <span className="text-sm font-semibold text-forest">
                    {t('paidFromFund', { amount: formatIdr(expense.savingsEntry.amountIdr) })}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Screen>
  )
}
