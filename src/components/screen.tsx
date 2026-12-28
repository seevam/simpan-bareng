import { ShieldCheck, UserRound } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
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
  /** Uses the width of a laptop. Without it, content stays as narrow as a form should be. */
  wide?: boolean
}

/** Frame shared by every screen, with the line that must always be shown. On a laptop the menu moves to the side. */
export async function Screen({ title, intro, hero, children, center, nav, wide }: Props) {
  const t = await getTranslations('Common')
  // Every screen with the menu starts at the same left edge, so nothing jumps between them.
  const width = wide || nav ? 'max-w-md lg:max-w-5xl' : 'max-w-md lg:max-w-xl'
  const narrow = nav && !wide ? 'lg:*:w-full lg:*:max-w-xl' : ''
  return (
    <div className={nav ? 'lg:pl-56' : ''}>
      <div className={`flex min-h-dvh flex-col ${nav ? 'pb-24 lg:pb-4' : 'pb-4'}`}>
        <div className="on-dark overflow-hidden rounded-b-3xl bg-forest text-white lg:rounded-none">
          <div className={`mx-auto grid ${width} gap-4 px-4 pt-3 pb-5 lg:px-8 lg:pt-5 lg:pb-8`}>
            <header className="flex items-center justify-between gap-2">
              <Link
                href={nav ? '/home' : '/'}
                className={`flex min-h-11 items-center gap-2 text-lg font-extrabold ${nav ? 'lg:invisible' : ''}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- a tiny SVG needs no resizing */}
                <img src="/favicon.svg" alt="" width={32} height={32} />
                Freewheel
              </Link>
              <div className="flex items-center gap-2">
                <LanguageSwitch />
                {nav && (
                  <Link
                    href="/profile"
                    aria-label={t('profile')}
                    className="flex size-11 items-center justify-center rounded-full bg-white/15"
                  >
                    <UserRound className="size-5" />
                  </Link>
                )}
              </div>
            </header>
            {title && (
              <div className="grid gap-1">
                <h1 className="text-2xl leading-tight font-extrabold break-words lg:text-3xl">{title}</h1>
                {intro && <p className="text-white/80">{intro}</p>}
              </div>
            )}
            {hero && <div className={`grid gap-4 ${nav && !wide ? 'lg:max-w-xl' : ''}`}>{hero}</div>}
          </div>
        </div>
        <main
          className={`mx-auto flex w-full ${width} flex-1 flex-col gap-5 px-4 py-5 lg:px-8 lg:py-8 ${narrow} ${center ? 'justify-center' : ''}`}
        >
          {children}
        </main>
        <footer className="mx-auto flex max-w-md items-center gap-2 px-4 py-2 text-sm font-semibold text-forest">
          <ShieldCheck className="size-5 shrink-0" />
          {t('notHoldingMoney')}
        </footer>
      </div>
      {nav && (
        <>
          <MainNav />
          <AppOpened />
        </>
      )}
    </div>
  )
}

/** Two columns on a laptop, one after the other on a phone. */
export function Columns({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">{children}</div>
}
