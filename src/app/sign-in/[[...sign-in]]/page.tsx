import { SignIn } from '@clerk/nextjs'
import { getTranslations } from 'next-intl/server'
import { Screen } from '@/components/screen'

export default async function SignInPage() {
  const t = await getTranslations('Common')
  return (
    <Screen center>
      <div className="flex justify-center">
        <SignIn fallbackRedirectUrl="/home" fallback={<p className="text-muted">{t('loading')}</p>} />
      </div>
    </Screen>
  )
}
