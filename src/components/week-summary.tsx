import { Plus } from 'lucide-react'
import { useFormatter, useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { canLogFor, toDbDate, type IsoDate } from '@/lib/dates'
import { formatIdr, formatShortIdr, formatWholeNumber } from '@/lib/money'
import type { Week } from '@/server/report'

/** Earnings per day, split into what was kept and what the bike cost. */
export function WeekChart({ week, today }: { week: Week; today: IsoDate }) {
  const t = useTranslations('Week')
  const locale = useLocale()
  const format = useFormatter()
  const top = Math.max(1, ...week.days.map(({ earningsIdr, bikeCostsIdr }) => Math.max(earningsIdr, bikeCostsIdr)))
  const share = (amount: number) => `${(amount / top) * 100}%`
  return (
    <div className="grid gap-3">
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-kept" aria-hidden />
          {t('kept')}
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-sm bg-cost" aria-hidden />
          {t('costs')}
        </li>
      </ul>
      <ul className="grid grid-cols-7">
        {week.days.map(({ date, logged, earningsIdr, bikeCostsIdr }) => {
          const weekday = format.dateTime(toDbDate(date), { weekday: 'short' })
          const long = format.dateTime(toDbDate(date), { weekday: 'long', day: 'numeric', month: 'long' })
          const canLog = canLogFor(date, today)
          const label =
            logged || bikeCostsIdr > 0
              ? t('dayAmounts', { day: long, earnings: formatIdr(earningsIdr), costs: formatIdr(bikeCostsIdr) })
              : t('dayMissing', { day: long })
          const keptIdr = Math.max(0, earningsIdr - bikeCostsIdr)
          const column = (
            <>
              <span className="flex h-28 w-full flex-col items-center justify-end gap-0.5">
                {earningsIdr > 0 && (
                  <span className="text-[11px] font-bold text-ink">{formatShortIdr(earningsIdr, locale)}</span>
                )}
                {bikeCostsIdr > 0 && (
                  <span className="min-h-1 w-6 shrink rounded-t-sm bg-cost" style={{ height: share(bikeCostsIdr) }} />
                )}
                {keptIdr > 0 && (
                  <span
                    className={`w-6 shrink bg-kept ${bikeCostsIdr > 0 ? '' : 'rounded-t-sm'}`}
                    style={{ height: share(keptIdr) }}
                  />
                )}
                {!logged && canLog && bikeCostsIdr === 0 && (
                  <span className="flex size-8 items-center justify-center rounded-full border-2 border-dashed border-forest/50 text-forest">
                    <Plus className="size-4" />
                  </span>
                )}
              </span>
              <span
                className={`w-full border-t border-line pt-1 text-center text-xs ${date === today ? 'font-extrabold text-forest' : 'text-muted'}`}
              >
                {weekday}
              </span>
            </>
          )
          return (
            <li key={date}>
              {canLog ? (
                <Link
                  href={`/log?date=${date}`}
                  aria-label={label}
                  title={label}
                  className="grid justify-items-center rounded-lg hover:bg-canvas"
                >
                  {column}
                </Link>
              ) : (
                <div role="img" aria-label={label} title={label} className="grid justify-items-center">
                  {column}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The week's sum: earnings minus bike costs is what was kept. */
export function WeekTotals({ week }: { week: Week }) {
  const t = useTranslations('Week')
  const rows = [
    { label: t('earnings', { rides: week.rides }), value: formatIdr(week.earningsIdr) },
    { label: t('costs'), value: `−${formatIdr(week.bikeCostsIdr)}` },
  ]
  return (
    <div className="grid gap-2">
      <dl className="grid gap-1.5">
        {rows.map(({ label, value }) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-muted">{label}</dt>
            <dd className="font-semibold whitespace-nowrap">{value}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-3 border-t border-line pt-2">
          <dt className="font-bold">{t('kept')}</dt>
          <dd className="text-xl font-extrabold whitespace-nowrap text-forest">{formatIdr(week.keptIdr)}</dd>
        </div>
      </dl>
      {week.costSharePercent !== null && (
        <p className="text-sm text-muted">{t('costShare', { percent: formatWholeNumber(week.costSharePercent) })}</p>
      )}
    </div>
  )
}
