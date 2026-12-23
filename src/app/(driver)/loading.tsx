import { getTranslations } from 'next-intl/server'
import { Screen } from '@/components/screen'

/** Shown at once when a driver taps a link, so a slow connection does not look like a dead button. */
export default async function Loading() {
  const t = await getTranslations('Common')
  return (
    <Screen nav title={t('loading')}>
      <div className="grid gap-4 motion-safe:animate-pulse" aria-hidden>
        <div className="h-14 rounded-2xl bg-line" />
        <div className="h-40 rounded-2xl bg-line" />
        <div className="h-24 rounded-2xl bg-line" />
      </div>
    </Screen>
  )
}
