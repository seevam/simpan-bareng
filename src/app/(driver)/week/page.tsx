import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { Columns, Screen } from '@/components/screen'
import { ShareWeek } from '@/components/share-week'
import { WeekChart, WeekTotals } from '@/components/week-summary'
import { addDays, canRecordFor, toDbDate, todayInJakarta, weekOf } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { getWeek } from '@/server/report'
import { requireDriver } from '@/server/session'

export default async function WeekPage({ searchParams }: { searchParams: Promise<{ of?: string | string[] }> }) {
  const { id: userId } = await requireDriver()
  const { of } = await searchParams
  const today = todayInJakarta()
  const week = await getWeek(getDb(), userId, canRecordFor(of, today) ? of : today)
  const current = week.start === weekOf(today).start
  const t = await getTranslations('Week')
  const format = await getFormatter()
  const range = format.dateTimeRange(toDbDate(week.start), toDbDate(week.end), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
  const arrow = 'flex size-12 items-center justify-center rounded-full bg-white/15'
  return (
    <Screen
      nav
      wide
      title={t('title')}
      hero={
        <div className="flex items-center justify-between lg:justify-start lg:gap-6">
          <Link href={`/week?of=${addDays(week.start, -7)}`} aria-label={t('previous')} className={arrow}>
            <ChevronLeft />
          </Link>
          <h2 className="text-center font-bold">{range}</h2>
          {current ? (
            <span className="size-12" />
          ) : (
            <Link href={`/week?of=${addDays(week.start, 7)}`} aria-label={t('next')} className={arrow}>
              <ChevronRight />
            </Link>
          )}
        </div>
      }
    >
      <Columns>
        <section className="card grid gap-4">
          <WeekChart week={week} today={today} />
          {week.hasRecords ? <WeekTotals week={week} /> : <p className="text-muted">{t('empty')}</p>}
        </section>
        {week.hasRecords && <ShareWeek key={week.start} week={week} range={range} />}
      </Columns>
    </Screen>
  )
}
