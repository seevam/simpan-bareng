import { ShieldCheck } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { AppOpened } from './app-opened'
import { LanguageSwitch } from './language-switch'
import { MainNav } from './main-nav'

type Props = {
  title?: string
  intro?: string
  /** More content for the green header, below the title. */
  hero?: React.ReactNode
  children: React.ReactNode
  center?: boolean
  /** For screens a set-up driver moves between. */
  nav?: boolean
}

/** Phone-width frame shared by every screen, with the line that must always be shown. */
export async function Screen({ title, intro, hero, children, center, nav }: Props) {
  const t = await getTranslations('Common')
  return (
    <div className={`flex min-h-dvh flex-col ${nav ? 'pb-24' : 'pb-4'}`}>
      <div className="on-dark overflow-hidden rounded-b-3xl bg-forest text-white">
        <div className="mx-auto grid max-w-md gap-4 px-4 pt-3 pb-5">
          <header className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-lg font-extrabold">
              {/* eslint-disable-next-line @next/next/no-img-element -- a tiny SVG needs no resizing */}
              <img src="/favicon.svg" alt="" width={32} height={32} />
              Freewheel
            </span>
            <LanguageSwitch />
          </header>
          {title && (
            <div className="grid gap-1">
              <h1 className="text-2xl leading-tight font-extrabold break-words">{title}</h1>
              {intro && <p className="text-white/80">{intro}</p>}
            </div>
          )}
          {hero}
        </div>
      </div>
      <main
        className={`mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-5 ${center ? 'justify-center' : ''}`}
      >
        {children}
      </main>
      <footer className="mx-auto flex max-w-md items-center gap-2 px-4 py-2 text-sm font-semibold text-forest">
        <ShieldCheck className="size-5 shrink-0" />
        {t('notHoldingMoney')}
      </footer>
      {nav && (
        <>
          <MainNav />
          <AppOpened />
        </>
      )}
    </div>
  )
}
