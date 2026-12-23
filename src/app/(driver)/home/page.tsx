import { ChevronRight, NotebookPen, PartyPopper, Pencil } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { BikeArt } from '@/components/bike-art'
import { FreshDay } from '@/components/fresh-day'
import { FundSummary } from '@/components/fund-summary'
import { Screen } from '@/components/screen'
import { WeekSummary } from '@/components/week-summary'
import { todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { getDashboard } from '@/server/dashboard'
import { requireDriver } from '@/server/session'

export default async function HomePage() {
  const { id: userId, name, settings } = await requireDriver()
  const today = todayInJakarta()
  const { balanceIdr, goalIdr, hasLogged, loggedToday, week } = await getDashboard(
    getDb(),
    userId,
    settings.goalIdr,
    today,
  )
  const t = await getTranslations('Home')
  const LogIcon = loggedToday ? Pencil : NotebookPen
  return (
    <Screen
      nav
      title={name ? t('greeting', { name }) : t('greetingNoName')}
      intro={hasLogged ? settings.bikeModel : t('firstLog')}
      hero={
        <>
          <BikeArt src="/moto-chainbreaker.webp" className="-my-3 h-36" />
          {(hasLogged || balanceIdr > 0) && <FundSummary balanceIdr={balanceIdr} goalIdr={goalIdr} />}
        </>
      }
    >
      <FreshDay today={today} />
      {balanceIdr >= goalIdr && (
        <Link href="/savings" className="card flex items-center gap-3 border-gold bg-gold-soft font-bold">
          <PartyPopper className="size-6 shrink-0 text-gold-dark" />
          <span className="flex-1">{t('nextGoal')}</span>
          <ChevronRight className="size-5 shrink-0" />
        </Link>
      )}
      <Link href="/log" className={`btn ${loggedToday ? 'btn-quiet' : 'btn-primary'}`}>
        <LogIcon className="size-5" />
        {t(loggedToday ? 'editToday' : 'logToday')}
      </Link>
      {(hasLogged || week.hasRecords) && <WeekSummary week={week} today={today} />}
    </Screen>
  )
}
