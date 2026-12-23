import { Check, Motorbike, Wallet } from 'lucide-react'
import { useFormatter, useTranslations } from 'next-intl'
import Link from 'next/link'
import { addDays, toDbDate, type IsoDate } from '@/lib/dates'
import { formatIdr, formatWholeNumber } from '@/lib/money'
import type { getDashboard } from '@/server/dashboard'
import { IconBadge } from './icons'

type Week = Awaited<ReturnType<typeof getDashboard>>['week']

export function WeekSummary({ week, today }: { week: Week; today: IsoDate }) {
  const t = useTranslations('Home')
  const format = useFormatter()
  const days = Array.from({ length: 7 }, (_, index) => addDays(week.start, index))
  return (
    <section className="card grid gap-4" aria-labelledby="week-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="week-title" className="text-lg font-extrabold text-forest">
          {t('weekTitle')}
        </h2>
        <p className="text-sm text-muted">
          {format.dateTimeRange(toDbDate(week.start), toDbDate(week.end), { day: 'numeric', month: 'short' })}
        </p>
      </div>
      <ul className="grid grid-cols-7 gap-1">
        {days.map((day) => {
          const logged = week.loggedDays.includes(day)
          const name = format.dateTime(toDbDate(day), { weekday: 'short' })
          const circle = 'flex size-9 items-center justify-center rounded-full text-sm font-bold'
          return (
            <li key={day}>
              {day > today ? (
                <span className="grid justify-items-center gap-1 text-xs text-muted">
                  {name}
                  <span className={`${circle} bg-canvas`}>{Number(day.slice(8))}</span>
                </span>
              ) : (
                <Link
                  href={`/log?date=${day}`}
                  aria-label={t(logged ? 'dayLogged' : 'dayMissing', {
                    day: format.dateTime(toDbDate(day), { weekday: 'long', day: 'numeric', month: 'long' }),
                  })}
                  className={`grid justify-items-center gap-1 text-xs ${day === today ? 'font-extrabold text-forest' : 'text-muted'}`}
                >
                  {name}
                  <span
                    className={`${circle} ${logged ? 'bg-forest text-white' : 'border-2 border-dashed border-forest/40 text-forest'}`}
                  >
                    {logged ? <Check className="size-5" strokeWidth={3} /> : Number(day.slice(8))}
                  </span>
                </Link>
              )}
            </li>
          )
        })}
      </ul>
      {week.hasRecords ? (
        <>
          <dl className="grid gap-3">
            <div className="flex items-center gap-3">
              <IconBadge icon={Wallet} />
              <div>
                <dt className="text-sm text-muted">{t('weekEarnings')}</dt>
                <dd className="text-xl font-extrabold">{formatIdr(week.earningsIdr)}</dd>
                <dd className="text-sm text-muted">{t('weekRides', { rides: week.rides })}</dd>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <IconBadge icon={Motorbike} gold />
              <div>
                <dt className="text-sm text-muted">{t('weekCosts')}</dt>
                <dd className="text-xl font-extrabold">{formatIdr(week.bikeCostsIdr)}</dd>
              </div>
            </div>
          </dl>
          {week.costSharePercent !== null && (
            <div className="grid gap-2">
              <div className="flex h-3 overflow-hidden rounded-full bg-lime" aria-hidden>
                <div className="bg-gold" style={{ width: `${Math.min(week.costSharePercent, 100)}%` }} />
              </div>
              <p className="text-sm font-semibold">
                {t('costShare', { percent: formatWholeNumber(week.costSharePercent) })}
              </p>
            </div>
          )}
        </>
      ) : (
        <p className="text-muted">{t('weekEmpty')}</p>
      )}
    </section>
  )
}
