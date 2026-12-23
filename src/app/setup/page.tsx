import { CircleHelp, NotebookPen, ShieldCheck, Trash2 } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { ConsentActions } from '@/components/consent-actions'
import { IconBadge } from '@/components/icons'
import { Screen } from '@/components/screen'
import { SettingsForm } from '@/components/settings-form'
import { requireUser } from '@/server/session'

export default async function SetupPage() {
  const user = await requireUser()
  if (!user.consentedAt) return <ConsentNote />
  if (user.settings) redirect('/home')

  const t = await getTranslations('Settings')
  return (
    <Screen title={t('setupTitle')} intro={t('setupIntro')}>
      <SettingsForm />
    </Screen>
  )
}

const consentParts = [
  { part: 'what', icon: NotebookPen },
  { part: 'why', icon: CircleHelp },
  { part: 'not', icon: ShieldCheck },
  { part: 'delete', icon: Trash2 },
] as const

async function ConsentNote() {
  const t = await getTranslations('Consent')
  return (
    <Screen title={t('title')} intro={t('intro')}>
      <dl className="card grid gap-4">
        {consentParts.map(({ part, icon }) => (
          <div key={part} className="flex gap-3">
            <IconBadge icon={icon} />
            <div>
              <dt className="font-bold">{t(`${part}Title`)}</dt>
              <dd className="text-muted">{t(part)}</dd>
            </div>
          </div>
        ))}
      </dl>
      <ConsentActions />
    </Screen>
  )
}
