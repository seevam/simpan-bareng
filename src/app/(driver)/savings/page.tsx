import { Minus, Motorbike, NotebookPen, Plus } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { DeleteRecord } from '@/components/delete-record'
import { EntryActions } from '@/components/entry-form'
import { FundSummary } from '@/components/fund-summary'
import { GoalForecast } from '@/components/goal-forecast'
import { GoalReached } from '@/components/goal-reached'
import { IconBadge } from '@/components/icons'
import { Screen } from '@/components/screen'
import { canLogFor, fromDbDate, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { formatIdr } from '@/lib/money'
import { getForecast } from '@/server/report'
import { getBalance } from '@/server/savings'
import { requireDriver } from '@/server/session'

const PAGE_SIZE = 30

export default async function SavingsPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  const { id: userId, settings } = await requireDriver()
  const show = Math.min(Math.max(Math.floor(Number((await searchParams).show)) || PAGE_SIZE, PAGE_SIZE), 5_000)
  const db = getDb()
  const [balanceIdr, found] = await Promise.all([
    getBalance(db, userId),
    db.savingsEntry.findMany({
      where: { userId },
      orderBy: [{ entryDate: 'desc' }, { createdAt: 'desc' }],
      take: show + 1,
    }),
  ])
  const forecast = await getForecast(db, userId, settings.goalIdr - balanceIdr)
  const entries = found.slice(0, show)
  const today = todayInJakarta()
  const t = await getTranslations('Savings')
  const format = await getFormatter()

  return (
    <Screen
      nav
      title={t('title')}
      hero={
        <>
          <FundSummary balanceIdr={balanceIdr} goalIdr={settings.goalIdr} />
          <GoalForecast forecast={forecast} />
        </>
      }
    >
      {balanceIdr >= settings.goalIdr && (
        <GoalReached
          balanceIdr={balanceIdr}
          settings={{
            bikeModel: settings.bikeModel,
            bikeType: settings.bikeType,
            odometerKm: settings.odometerKm,
            goalIdr: settings.goalIdr,
            perRideIdr: settings.perRideIdr,
          }}
        />
      )}
      <EntryActions balanceIdr={balanceIdr} today={today} />

      <section className="grid content-start gap-2">
        <h2 className="text-lg font-extrabold text-forest">{t('history')}</h2>
        {entries.length === 0 && <p className="text-muted">{t('empty')}</p>}
        <ul className="card divide-y divide-line py-0 empty:hidden">
          {entries.map((entry) => {
            const day = fromDbDate(entry.entryDate)
            const manual = !entry.dailyLogId && !entry.expenseId
            const source = entry.dailyLogId
              ? t('fromLog')
              : entry.expenseId
                ? t('fromExpense')
                : t(entry.type === 'add' ? 'manualAdd' : 'manualUse')
            // A log more than 7 days old can no longer be changed, so it gets no link.
            const link = entry.expenseId
              ? `/expenses/${entry.expenseId}`
              : entry.dailyLogId && canLogFor(day, today)
                ? `/log?date=${day}`
                : null
            return (
              <li key={entry.id} className="flex gap-3 py-3">
                <IconBadge
                  icon={
                    entry.dailyLogId ? NotebookPen : entry.expenseId ? Motorbike : entry.type === 'add' ? Plus : Minus
                  }
                  gold={entry.type === 'use'}
                />
                <div className="grid min-w-0 flex-1 gap-1">
                  <div className="flex items-baseline justify-between gap-3">
                    {link ? (
                      <Link href={link} className="font-semibold underline">
                        {source}
                      </Link>
                    ) : (
                      <span className="font-semibold">{source}</span>
                    )}
                    <span className={`font-bold whitespace-nowrap ${entry.type === 'add' ? 'text-forest' : ''}`}>
                      {entry.type === 'add' ? '+' : '−'}
                      {formatIdr(entry.amountIdr)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3">
                    <span className="text-sm text-muted">
                      {format.dateTime(entry.entryDate, { dateStyle: 'medium' })}
                    </span>
                    {manual && <DeleteRecord path={`/api/savings/${entry.id}`} question={t('confirmDelete')} />}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        {found.length > show && (
          <Link href={`/savings?show=${show + PAGE_SIZE}`} scroll={false} className="btn btn-quiet">
            {t('more')}
          </Link>
        )}
      </section>
    </Screen>
  )
}
