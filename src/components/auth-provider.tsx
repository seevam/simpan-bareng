'use client'

import { idID } from '@clerk/localizations/id-ID'
import { ClerkProvider } from '@clerk/nextjs'
import type { Locale } from '@/i18n/config'

/**
 * A client component so Clerk's Indonesian texts are downloaded once as a script. Passed from
 * the server layout they would be sent again with every page and every refresh.
 */
export function AuthProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <ClerkProvider
      // Clerk is in English by default.
      localization={locale === 'id' ? idID : undefined}
      appearance={{
        variables: { colorPrimary: '#0f3d2e', borderRadius: '0.75rem', fontFamily: 'var(--font-jakarta), sans-serif' },
      }}
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  )
}
