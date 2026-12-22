import { getRequestConfig } from 'next-intl/server'
import { cookies } from 'next/headers'
import { TIME_ZONE } from '@/lib/dates'
import { defaultLocale, isLocale, LOCALE_COOKIE } from './config'

export default getRequestConfig(async () => {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value
  const locale = isLocale(saved) ? saved : defaultLocale
  return {
    locale,
    timeZone: TIME_ZONE,
    messages: (await import(`../../messages/${locale}.json`)).default,
  }
})
