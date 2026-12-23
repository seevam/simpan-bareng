import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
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
  return (
    <Screen nav>
      <FreshDay today={today} />
      <h1 className="text-2xl font-extrabold break-words text-forest">
        {name ? t('greeting', { name }) : t('greetingNoName')}
      </h1>
      {!hasLogged && <p>{t('firstLog')}</p>}
      <Link href="/log" className={`btn ${loggedToday ? 'btn-quiet' : 'btn-primary'}`}>
        {t(loggedToday ? 'editToday' : 'logToday')}
      </Link>
      {(hasLogged || balanceIdr > 0) && <FundSummary balanceIdr={balanceIdr} goalIdr={goalIdr} />}
      {balanceIdr >= goalIdr && (
        <Link href="/savings" className="btn btn-quiet">
          {t('nextGoal')}
        </Link>
      )}
      {(hasLogged || week.hasRecords) && <WeekSummary week={week} />}
    </Screen>
  )
}
