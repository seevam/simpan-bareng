'use client'

import { House, Motorbike, PiggyBank, Plus, ReceiptText } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/home', label: 'home', icon: House },
  { href: '/expenses', label: 'expenses', icon: ReceiptText },
  { href: '/log', label: 'log', icon: Plus },
  { href: '/savings', label: 'savings', icon: PiggyBank },
  { href: '/bike', label: 'bike', icon: Motorbike },
] as const

/** Along the bottom on a phone, down the side on a laptop. Logging is the main thing to do, so it stands out. */
export function MainNav() {
  const t = useTranslations('Common')
  const pathname = usePathname()
  return (
    <nav
      aria-label={t('menu')}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:w-56 lg:border-t-0 lg:border-r lg:pb-0"
    >
      <p className="hidden items-center gap-2 px-5 pt-5 pb-6 text-lg font-extrabold text-forest lg:flex">
        {/* eslint-disable-next-line @next/next/no-img-element -- a tiny SVG needs no resizing */}
        <img src="/favicon.svg" alt="" width={32} height={32} />
        Freewheel
      </p>
      <ul className="mx-auto grid max-w-md grid-cols-5 gap-1 px-2 py-1.5 lg:grid-cols-1 lg:px-3">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined}
              className="group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-[13px] font-bold text-muted aria-[current=page]:text-forest lg:min-h-12 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base lg:hover:bg-canvas lg:aria-[current=page]:bg-forest-soft"
            >
              <span
                className={
                  href === '/log'
                    ? 'flex h-8 w-12 items-center justify-center rounded-full bg-forest text-white lg:size-7'
                    : 'flex h-8 w-12 items-center justify-center rounded-full group-aria-[current=page]:bg-forest-soft lg:size-7 lg:bg-transparent!'
                }
              >
                <Icon
                  className={`size-6 ${href === '/log' ? 'lg:size-5' : ''} group-aria-[current=page]:stroke-[2.5]`}
                />
              </span>
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
