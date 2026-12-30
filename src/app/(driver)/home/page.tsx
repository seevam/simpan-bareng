import { ChevronRight, Motorbike, PartyPopper, Pencil, Plus, ReceiptText } from 'lucide-react'
import { getFormatter, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { FreshDay } from '@/components/fresh-day'
import { FundSummary } from '@/components/fund-summary'
import { GearsCard } from '@/components/gears-card'
import { GoalForecast } from '@/components/goal-forecast'
import { serviceIcons } from '@/components/icons'
import { Route, Stop } from '@/components/route'
import { Columns, Screen } from '@/components/screen'
import { ServiceText } from '@/components/service-text'
import { WeekChart, WeekTotals } from '@/components/week-summary'
import { toDbDate, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { formatIdr, formatWholeNumber } from '@/lib/money'
import { getBike } from '@/server/bike'
import { getDashboard } from '@/server/dashboard'
import { getGears } from '@/server/gears'
import { getBestDay, getForecast } from '@/server/report'
import { requireDriver } from '@/server/session'

export default async function HomePage() {
  const { id: userId, name, settings } = await requireDriver()
  const today = todayInJakarta()
  const db = getDb()
  const [{ balanceIdr, goalIdr, hasLogged, loggedToday, week }, bike, bestDay, gears] = await Promise.all([
    getDashboard(db, userId, settings.goalIdr, today),
    getBike(db, userId, settings, today),
    getBestDay(db, userId, today),
    getGears(db, userId, today),
  ])
  const forecast = await getForecast(db, userId, goalIdr - balanceIdr, today)
  const day = week.days.find(({ date }) => date === today)!
  const t = await getTranslations('Home')
  const service = await getTranslations('Service')
  const weekText = await getTranslations('Week')
  const format = await getFormatter()
  const greeting = name ? t('greeting', { name }) : t('greetingNoName')
  return (
    <Screen
      nav
      wide
      hero={
        <div className="grid gap-4 lg:grid-cols-2 lg:items-end lg:gap-8">
          <div className="grid gap-1">
            <h1 className="font-semibold break-words text-white/80">{greeting}</h1>
            {loggedToday ? (
              <>
                <p className="text-lg font-bold">{t('keptToday')}</p>
                <p className="text-4xl leading-tight font-extrabold">{formatIdr(day.earningsIdr - day.bikeCostsIdr)}</p>
                <p className="text-sm text-white/80">
                  {day.bikeCostsIdr > 0
                    ? t('keptFrom', { earnings: formatIdr(day.earningsIdr), costs: formatIdr(day.bikeCostsIdr) })
                    : t('noCostsToday')}
                </p>
              </>
            ) : (
              <p className="text-2xl leading-tight font-extrabold text-balance">
                {t(hasLogged ? 'notLogged' : 'firstLog')}
              </p>
            )}
          </div>
          {loggedToday ? (
            <div className="grid grid-cols-2 gap-3">
              <Link href="/expenses/new?category=fuel" className="btn btn-lime">
                <ReceiptText className="hidden size-5 shrink-0 sm:block" />
                {t('addCost')}
              </Link>
              <Link href="/log" className="btn btn-glass">
                <Pencil className="hidden size-5 shrink-0 sm:block" />
                {t('editToday')}
              </Link>
            </div>
          ) : (
            <Link href="/log" className="btn btn-lime">
              <Plus className="size-5" />
              {t('logToday')}
            </Link>
          )}
        </div>
      }
    >
      <FreshDay today={today} />
      <Columns>
        <div className="grid gap-5 lg:gap-8">
          <GearsCard {...gears} />
          {balanceIdr >= goalIdr && (
            <Link href="/savings" className="card flex items-center gap-3 border-gold bg-gold-soft font-bold">
              <PartyPopper className="size-6 shrink-0 text-gold-dark" />
              <span className="flex-1">{t('nextGoal')}</span>
              <ChevronRight className="size-5 shrink-0" />
            </Link>
          )}
          <section className="card grid gap-3">
            <FundSummary light balanceIdr={balanceIdr} goalIdr={goalIdr} />
            <GoalForecast forecast={forecast} />
            <Link href="/savings" className="link justify-self-start">
              {t('toSavings')}
            </Link>
          </section>
          <section className="grid gap-3 lg:px-4" aria-labelledby="service-title">
            <h2 id="service-title" className="section-title">
              {service('ahead')}
            </h2>
            <Route>
              <Stop tone="here" marker={<Motorbike className="size-5" />}>
                <p className="font-bold">{service('now', { km: formatWholeNumber(bike.currentKm) })}</p>
              </Stop>
              {bike.services.slice(0, 3).map((status) => {
                const Icon = serviceIcons[status.item]
                return (
                  <Stop key={status.item} tone={status.state} marker={<Icon className="size-5" />}>
                    <Link href={`/bike#${status.item}`} className="flex min-h-11 items-center justify-between gap-2">
                      <span className="grid">
                        <span className="font-bold">{service(status.item)}</span>
                        <ServiceText status={status} />
                      </span>
                      <ChevronRight className="size-5 shrink-0 text-muted" />
                    </Link>
                  </Stop>
                )
              })}
            </Route>
          </section>
        </div>
        <section className="card grid gap-4" aria-labelledby="week-title">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 id="week-title" className="section-title">
              {weekText('thisWeek')}
            </h2>
            <p className="text-sm text-muted">
              {format.dateTimeRange(toDbDate(week.start), toDbDate(week.end), { day: 'numeric', month: 'short' })}
            </p>
          </div>
          <WeekChart week={week} today={today} />
          {week.hasRecords ? <WeekTotals week={week} /> : <p className="text-muted">{weekText('empty')}</p>}
          {bestDay && (
            <p className="rounded-xl bg-lime-soft p-3 text-sm font-semibold">
              {weekText('bestDay', {
                day: format.dateTime(toDbDate(bestDay.example), { weekday: 'long' }),
                amount: formatIdr(bestDay.averageIdr),
              })}
            </p>
          )}
          <Link href="/week" className="link justify-self-start">
            {weekText('open')}
          </Link>
        </section>
      </Columns>
    </Screen>
  )
}
