import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { ConsentActions } from '@/components/consent-actions'
import { Screen } from '@/components/screen'
import { SettingsForm } from '@/components/settings-form'
import { requireUser } from '@/server/session'

export default async function SetupPage() {
  const user = await requireUser()
  if (!user.consentedAt) return <ConsentNote />
  if (user.settings) redirect('/home')

  const t = await getTranslations('Settings')
  return (
    <Screen>
      <div className="grid gap-1">
        <h1 className="text-2xl font-extrabold text-forest">{t('setupTitle')}</h1>
        <p className="text-muted">{t('setupIntro')}</p>
      </div>
      <SettingsForm />
    </Screen>
  )
}

async function ConsentNote() {
  const t = await getTranslations('Consent')
  return (
    <Screen>
      <div className="grid gap-1">
        <h1 className="text-2xl font-extrabold text-forest">{t('title')}</h1>
        <p className="text-muted">{t('intro')}</p>
      </div>
      <dl className="card grid gap-3 text-sm">
        {(['what', 'why', 'not', 'delete'] as const).map((part) => (
          <div key={part}>
            <dt className="font-bold">{t(`${part}Title`)}</dt>
            <dd className="text-muted">{t(part)}</dd>
          </div>
        ))}
      </dl>
      <ConsentActions />
    </Screen>
  )
}
