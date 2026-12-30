import { getFormatter, getTranslations } from 'next-intl/server'
import { LogForm } from '@/components/log-form'
import { Screen } from '@/components/screen'
import { canLogFor, fromDbDate, loggableDays, toDbDate, todayInJakarta } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { getPushKeys } from '@/server/push'
import { getReader } from '@/server/screenshot'
import { requireDriver } from '@/server/session'

export default async function LogPage({ searchParams }: { searchParams: Promise<{ date?: string | string[] }> }) {
  const user = await requireDriver()
  const { date } = await searchParams
  const today = todayInJakarta()
  const day = typeof date === 'string' && canLogFor(date, today) ? date : today

  const days = loggableDays(today)
  const logs = await getDb().dailyLog.findMany({
    where: { userId: user.id, logDate: { gte: toDbDate(days.at(-1)!), lte: toDbDate(today) } },
    include: { savingsEntry: true },
  })
  const byDay = new Map(logs.map((log) => [fromDbDate(log.logDate), log]))
  const log = byDay.get(day)

  const t = await getTranslations('Log')
  const format = await getFormatter()
  return (
    <Screen nav title={t('title')}>
      <LogForm
        key={day}
        day={day}
        today={today}
        days={days.map((option) => ({
          date: option,
          logged: byDay.has(option),
          // Written here because not every phone knows the Indonesian day names.
          weekday: format.dateTime(toDbDate(option), { weekday: 'long' }),
          written: format.dateTime(toDbDate(option), { weekday: 'long', day: 'numeric', month: 'long' }),
        }))}
        saved={log && { rides: log.rides, earningsIdr: log.earningsIdr, savingIdr: log.savingsEntry?.amountIdr ?? 0 }}
        goalIdr={user.settings.goalIdr}
        canReadScreenshots={getReader() !== null}
        pushKey={getPushKeys()?.publicKey ?? null}
        perRideIdr={user.settings.perRideIdr}
      />
    </Screen>
  )
}
