import { useFormatter, useTranslations } from 'next-intl'
import { toDbDate } from '@/lib/dates'
import { formatIdr, formatWholeNumber } from '@/lib/money'
import type { getDashboard } from '@/server/dashboard'

type Week = Awaited<ReturnType<typeof getDashboard>>['week']

export function WeekSummary({ week }: { week: Week }) {
  const t = useTranslations('Home')
  const format = useFormatter()
  return (
    <section className="card grid gap-3" aria-labelledby="week-title">
      <div>
        <h2 id="week-title" className="font-bold">
          {t('weekTitle')}
        </h2>
        <p className="text-sm text-muted">
          {format.dateTimeRange(toDbDate(week.start), toDbDate(week.end), { day: 'numeric', month: 'short' })}
        </p>
      </div>
      {week.hasRecords ? (
        <>
          <dl className="grid gap-3">
            <div>
              <dt className="text-sm text-muted">{t('weekEarnings')}</dt>
              <dd className="text-2xl font-extrabold">{formatIdr(week.earningsIdr)}</dd>
              <dd className="text-sm text-muted">{t('weekRides', { rides: week.rides })}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted">{t('weekCosts')}</dt>
              <dd className="text-2xl font-extrabold">{formatIdr(week.bikeCostsIdr)}</dd>
            </div>
          </dl>
          {week.costSharePercent !== null && (
            <p className="border-t border-line pt-3 text-sm font-semibold">
              {t('costShare', { percent: formatWholeNumber(week.costSharePercent) })}
            </p>
          )}
        </>
      ) : (
        <p className="text-muted">{t('weekEmpty')}</p>
      )}
    </section>
  )
}
