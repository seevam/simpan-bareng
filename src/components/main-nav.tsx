'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/home', label: 'home' },
  { href: '/log', label: 'log' },
  { href: '/savings', label: 'savings' },
  { href: '/expenses', label: 'expenses' },
  { href: '/profile', label: 'profile' },
] as const

export function MainNav() {
  const t = useTranslations('Common')
  const pathname = usePathname()
  return (
    <nav
      aria-label={t('menu')}
      className="fixed inset-x-0 bottom-0 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 gap-1 p-2">
        {items.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined}
              className="flex min-h-12 items-center justify-center rounded-xl text-sm font-bold text-muted aria-[current=page]:bg-forest-soft aria-[current=page]:text-forest"
            >
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
