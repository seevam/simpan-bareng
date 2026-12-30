import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import { AuthProvider } from '@/components/auth-provider'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' })

export const viewport: Viewport = { themeColor: '#0f3d2e' }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Meta')
  return { title: t('title'), description: t('description'), icons: '/favicon.svg', other: { google: 'notranslate' } }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale()
  return (
    // The app has its own languages. A browser that translates it too shows English after choosing Indonesian.
    <html lang={locale} translate="no" className={jakarta.variable}>
      <body className="font-sans antialiased">
        <AuthProvider locale={locale}>
          <NextIntlClientProvider>{children}</NextIntlClientProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
