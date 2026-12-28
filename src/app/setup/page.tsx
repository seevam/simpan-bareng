import { CircleHelp, Flag, Gauge, Megaphone, NotebookPen, PiggyBank, ShieldCheck, Trash2 } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { ConsentActions } from '@/components/consent-actions'
import { DeleteAccount } from '@/components/delete-account'
import { IconBadge } from '@/components/icons'
import { Route, Stop } from '@/components/route'
import { Screen } from '@/components/screen'
import { SettingsForm } from '@/components/settings-form'
import { hasConsented } from '@/lib/consent'
import { requireUser } from '@/server/session'

/** Where a feature on the landing page leads once the bike is set up. */
const destinations = ['home', 'bike', 'savings', 'log', 'week'] as const

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const user = await requireUser()
  const { next } = await searchParams
  // Only these, so a link can never send a driver to another site.
  const destination = `/${destinations.find((known) => known === next) ?? 'home'}`
  if (!hasConsented(user)) return <ConsentNote updated={user.consentedAt !== null} />
  if (user.settings) redirect(destination)

  const t = await getTranslations('Settings')
  return (
    <Screen title={t('setupTitle')} intro={t('setupIntro')}>
      <section className="grid gap-3">
        <h2 className="section-title">{t('whyTitle')}</h2>
        <Route>
          {reasons.map(({ text, icon: Icon }) => (
            <Stop key={text} marker={<Icon className="size-5" />}>
              <p>{t(text)}</p>
            </Stop>
          ))}
        </Route>
      </section>
      <SettingsForm next={destination} />
    </Screen>
  )
}

const reasons = [
  { text: 'whyOdometer', icon: Gauge },
  { text: 'whyGoal', icon: Flag },
  { text: 'whyPerRide', icon: PiggyBank },
] as const

const consentParts = [
  { part: 'what', icon: NotebookPen },
  { part: 'why', icon: CircleHelp },
  { part: 'share', icon: Megaphone },
  { part: 'not', icon: ShieldCheck },
  { part: 'delete', icon: Trash2 },
] as const

/** `updated` is for drivers who accepted an earlier version. */
async function ConsentNote({ updated }: { updated: boolean }) {
  const t = await getTranslations('Consent')
  return (
    <Screen title={t(updated ? 'updatedTitle' : 'title')} intro={t(updated ? 'updatedIntro' : 'intro')}>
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
      {/* A driver who refuses the new note cannot reach Profile, and must still be able to delete everything. */}
      {updated && <DeleteAccount />}
    </Screen>
  )
}
