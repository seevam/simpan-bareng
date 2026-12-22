import { enUS } from '@clerk/localizations/en-US'
import { idID } from '@clerk/localizations/id-ID'
import { ClerkProvider } from '@clerk/nextjs'
import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' })

export const viewport: Viewport = { themeColor: '#0f3d2e' }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Meta')
  return { title: t('title'), description: t('description'), icons: '/favicon.svg' }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  return (
    <html lang={locale} className={jakarta.variable}>
      <body className="font-sans antialiased">
        <ClerkProvider
          localization={locale === 'id' ? idID : enUS}
          appearance={{ variables: { colorPrimary: '#0f3d2e' } }}
          afterSignOutUrl="/"
        >
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </ClerkProvider>
      </body>
    </html>
  )
}
