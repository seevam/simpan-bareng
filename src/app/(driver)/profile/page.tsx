import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { DeleteAccount } from '@/components/delete-account'
import { FeedbackForm } from '@/components/feedback-form'
import { ReminderToggle } from '@/components/reminder-toggle'
import { Screen } from '@/components/screen'
import { SettingsForm } from '@/components/settings-form'
import { SignOutButton } from '@/components/sign-out-button'
import { getPushKeys } from '@/server/push'
import { requireDriver } from '@/server/session'

export default async function ProfilePage() {
  const { settings, role } = await requireDriver()
  const t = await getTranslations('Profile')
  const pushKeys = getPushKeys()
  const common = await getTranslations('Common')
  return (
    <Screen nav title={t('title')}>
      {pushKeys && <ReminderToggle publicKey={pushKeys.publicKey} />}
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
