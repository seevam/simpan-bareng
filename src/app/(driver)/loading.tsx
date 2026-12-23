import { getTranslations } from 'next-intl/server'
import { Screen } from '@/components/screen'

/** Shown at once when a driver taps a link, so a slow connection does not look like a dead button. */
export default async function Loading() {
  const t = await getTranslations('Common')
  return (
    <Screen nav>
      <p role="status" className="text-muted">
        {t('loading')}
      </p>
    </Screen>
  )
}
