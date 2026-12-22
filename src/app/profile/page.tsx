import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { DeleteAccount } from '@/components/delete-account'
import { Screen } from '@/components/screen'
import { SettingsForm } from '@/components/settings-form'
import { SignOutButton } from '@/components/sign-out-button'
import { requireDriver } from '@/server/session'

export default async function ProfilePage() {
  const { settings } = await requireDriver()
  const t = await getTranslations('Profile')
  const common = await getTranslations('Common')
  return (
    <Screen>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-forest">{t('title')}</h1>
        <Link href="/home" className="flex min-h-11 items-center font-semibold text-forest">
          {common('home')}
        </Link>
      </div>
      <SettingsForm
        initial={{
          bikeModel: settings.bikeModel,
          bikeType: settings.bikeType,
          odometerKm: settings.odometerKm,
          goalIdr: settings.goalIdr,
          perRideIdr: settings.perRideIdr,
        }}
      />
      <hr className="border-line" />
      <SignOutButton>{common('signOut')}</SignOutButton>
      <DeleteAccount />
    </Screen>
  )
}
