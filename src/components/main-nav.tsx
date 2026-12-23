'use client'

import { House, NotebookPen, PiggyBank, UserRound, Wrench } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const items = [
  { href: '/home', label: 'home', icon: House },
  { href: '/log', label: 'log', icon: NotebookPen },
  { href: '/savings', label: 'savings', icon: PiggyBank },
  { href: '/expenses', label: 'expenses', icon: Wrench },
  { href: '/profile', label: 'profile', icon: UserRound },
] as const

export function MainNav() {
  const t = useTranslations('Common')
  const pathname = usePathname()
  return (
    <nav
      aria-label={t('menu')}
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 gap-1 px-2 py-1.5">
        {items.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={pathname === href || pathname.startsWith(`${href}/`) ? 'page' : undefined}
              className="group flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-[13px] font-bold text-muted aria-[current=page]:bg-forest-soft aria-[current=page]:text-forest"
            >
              <Icon className="size-6 group-aria-[current=page]:stroke-[2.5]" />
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
