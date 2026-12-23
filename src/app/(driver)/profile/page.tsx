import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { DeleteAccount } from '@/components/delete-account'
import { FeedbackForm } from '@/components/feedback-form'
import { Screen } from '@/components/screen'
import { SettingsForm } from '@/components/settings-form'
import { SignOutButton } from '@/components/sign-out-button'
import { requireDriver } from '@/server/session'

export default async function ProfilePage() {
  const { settings, role } = await requireDriver()
  const t = await getTranslations('Profile')
  const common = await getTranslations('Common')
  return (
    <Screen nav>
      <h1 className="text-2xl font-extrabold text-forest">{t('title')}</h1>
      <SettingsForm
        initial={{
          bikeModel: settings.bikeModel,
          bikeType: settings.bikeType,
          odometerKm: settings.odometerKm,
          goalIdr: settings.goalIdr,
          perRideIdr: settings.perRideIdr,
        }}
      />
      <FeedbackForm />
      {role === 'admin' && (
        <Link href="/admin" className="btn btn-quiet">
          {common('admin')}
        </Link>
      )}
      <SignOutButton>{common('signOut')}</SignOutButton>
      <DeleteAccount />
    </Screen>
  )
}
