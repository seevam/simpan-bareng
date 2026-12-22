import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Screen } from '@/components/screen'
import { getUser } from '@/server/session'

export default async function LandingPage() {
  if (await getUser()) redirect('/home')
  const t = await getTranslations('Landing')
  return (
    <Screen center>
      <h1 className="text-3xl leading-tight font-extrabold text-balance text-forest">{t('promise')}</h1>
      <p className="text-muted">{t('body')}</p>
      <Link href="/sign-up" className="btn btn-primary">
        {t('signUp')}
      </Link>
      <Link href="/sign-in" className="btn btn-quiet">
        {t('signIn')}
      </Link>
    </Screen>
  )
}
