import { getTranslations } from 'next-intl/server'
import { AppOpened } from './app-opened'
import { LanguageSwitch } from './language-switch'
import { MainNav } from './main-nav'

/** Phone-width frame shared by every screen, with the line that must always be shown. */
export async function Screen({
  children,
  center,
  nav,
}: {
  children: React.ReactNode
  center?: boolean
  /** For screens a set-up driver moves between. */
  nav?: boolean
}) {
  const t = await getTranslations('Common')
  return (
    <div className={`mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-4 ${nav ? 'pb-24' : 'pb-4'}`}>
      <header className="flex items-center justify-between gap-2">
        <span className="text-lg font-extrabold text-forest">Freewheel</span>
        <LanguageSwitch />
      </header>
      <main className={`flex flex-1 flex-col gap-5 py-6 ${center ? 'justify-center' : ''}`}>{children}</main>
      <footer className="rounded-2xl bg-forest-soft px-4 py-3 text-sm text-forest">{t('notHoldingMoney')}</footer>
      {nav && (
        <>
          <MainNav />
          <AppOpened />
        </>
      )}
    </div>
  )
}
