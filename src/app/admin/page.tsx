import { getFormatter, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { Screen } from '@/components/screen'
import { TIME_ZONE, toDbDate } from '@/lib/dates'
import { getDb } from '@/lib/db'
import { formatIdr } from '@/lib/money'
import { requireAdmin } from '@/server/session'
import { getMetrics } from '@/server/usage'

const PAGE_SIZE = 30

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ show?: string | string[] }> }) {
  await requireAdmin()
  const show = Math.min(Math.max(Math.floor(Number((await searchParams).show)) || PAGE_SIZE, PAGE_SIZE), 5_000)
  const db = getDb()
  const [metrics, found] = await Promise.all([
    getMetrics(db),
    db.feedback.findMany({
      where: { user: { role: 'driver', isTest: false } },
      orderBy: { createdAt: 'desc' },
      take: show + 1,
      include: { user: { select: { name: true } } },
    }),
  ])
  const { week2, weeks } = metrics
  const [thisWeek] = weeks
  const t = await getTranslations('Admin')
  const format = await getFormatter()

  const figures = [
    { label: t('registered'), value: String(metrics.registered), note: t('registeredNote') },
    { label: t('active'), value: String(thisWeek!.activeDrivers), note: t('activeNote') },
    {
      label: t('week2'),
      value: week2.eligible > 0 ? `${Math.round((week2.returned / week2.eligible) * 100)}%` : '–',
      note: week2.eligible > 0 ? t('week2Note', week2) : t('week2None'),
    },
    { label: t('saved'), value: formatIdr(metrics.savedIdr), note: t('savedNote') },
    {
      label: t('repairs'),
      value: String(metrics.repairsCovered),
      note: t('repairsNote', { repairs: metrics.repairs }),
    },
  ]

  return (
    <Screen>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-forest">{t('title')}</h1>
        <Link href="/home" className="flex min-h-11 items-center font-semibold text-forest underline">
          {t('back')}
        </Link>
      </div>
      <p className="text-sm text-muted">{t('intro')}</p>
      <dl className="grid gap-2">
        {figures.map(({ label, value, note }) => (
          <div key={label} className="card">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-extrabold">{value}</dd>
            <dd className="text-sm text-muted">{note}</dd>
          </div>
        ))}
      </dl>

      <section className="card grid gap-2">
        <h2 className="font-bold">{t('weeksTitle')}</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-1 font-semibold">{t('week')}</th>
              <th className="py-1 text-right font-semibold">{t('weekActive')}</th>
              <th className="py-1 text-right font-semibold">{t('weekDays')}</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week.start} className="border-t border-line">
                <td className="py-2">
                  {format.dateTimeRange(toDbDate(week.start), toDbDate(week.end), { day: 'numeric', month: 'short' })}
                </td>
                <td className="py-2 text-right">{week.activeDrivers}</td>
                <td className="py-2 text-right">
                  {week.averageDaysLogged === null ? '–' : format.number(week.averageDaysLogged)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm text-muted">{t('weeksNote')}</p>
      </section>

      <section className="grid gap-2">
        <h2 className="text-lg font-extrabold text-forest">{t('feedback')}</h2>
        {found.length === 0 && <p className="text-muted">{t('noFeedback')}</p>}
        <ul className="grid gap-2">
          {found.slice(0, show).map((item) => (
            <li key={item.id} className="card grid gap-1 py-3">
              <p className="font-bold">{t('rated', { rating: item.rating })}</p>
              {item.message && <p className="break-words whitespace-pre-wrap">{item.message}</p>}
              <p className="text-sm break-words text-muted">
                {item.user.name ?? t('noName')} ·{' '}
                {format.dateTime(item.createdAt, { dateStyle: 'medium', timeZone: TIME_ZONE })}
              </p>
            </li>
          ))}
        </ul>
        {found.length > show && (
          <Link href={`/admin?show=${show + PAGE_SIZE}`} scroll={false} className="btn btn-quiet">
            {t('more')}
          </Link>
        )}
      </section>
    </Screen>
  )
}
