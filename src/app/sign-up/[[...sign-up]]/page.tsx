import { SignUp } from '@clerk/nextjs'
import { getTranslations } from 'next-intl/server'
import { Screen } from '@/components/screen'

export default async function SignUpPage() {
  const t = await getTranslations('Common')
  return (
    <Screen center>
      <div className="flex justify-center">
        <SignUp fallbackRedirectUrl="/setup" fallback={<p className="text-muted">{t('loading')}</p>} />
      </div>
    </Screen>
  )
}
