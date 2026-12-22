import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { FundSummary } from '@/components/fund-summary'
import { Screen } from '@/components/screen'
import { toDbDate, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { getBalance } from '@/server/savings'
import { requireDriver } from '@/server/session'

// This week's earnings against bike costs arrive with step 5.
export default async function HomePage() {
  const { id: userId, name, settings } = await requireDriver()
  const db = getDb()
  const [balanceIdr, logCount, todaysLog] = await Promise.all([
    getBalance(db, userId),
    db.dailyLog.count({ where: { userId } }),
    db.dailyLog.findUnique({ where: { userId_logDate: { userId, logDate: toDbDate(todayInJakarta()) } } }),
  ])
  const t = await getTranslations('Home')
  return (
    <Screen nav>
      <h1 className="text-2xl font-extrabold break-words text-forest">
        {name ? t('greeting', { name }) : t('greetingNoName')}
      </h1>
      {logCount === 0 && <p>{t('firstLog')}</p>}
      <Link href="/log" className={`btn ${todaysLog ? 'btn-quiet' : 'btn-primary'}`}>
        {t(todaysLog ? 'editToday' : 'logToday')}
      </Link>
      {(logCount > 0 || balanceIdr > 0) && <FundSummary balanceIdr={balanceIdr} goalIdr={settings.goalIdr} />}
    </Screen>
  )
}
