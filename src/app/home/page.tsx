import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { Screen } from '@/components/screen'
import { formatIdr } from '@/lib/money'
import { requireDriver } from '@/server/session'

// The repair fund, weekly totals and "Log today" button arrive with steps 3 to 5.
export default async function HomePage() {
  const { name, settings } = await requireDriver()
  const t = await getTranslations('Home')
  const common = await getTranslations('Common')
  return (
    <Screen>
      <h1 className="text-2xl font-extrabold break-words text-forest">
        {name ? t('greeting', { name }) : t('greetingNoName')}
      </h1>
      <p>{t('ready')}</p>
      <dl className="card grid gap-3">
        <div>
          <dt className="text-sm text-muted">{t('goal')}</dt>
          <dd className="text-xl font-bold">{formatIdr(settings.goalIdr)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">{t('perRide')}</dt>
          <dd className="text-xl font-bold">{formatIdr(settings.perRideIdr)}</dd>
        </div>
      </dl>
      <Link href="/profile" className="btn btn-quiet">
        {common('profile')}
      </Link>
    </Screen>
  )
}
