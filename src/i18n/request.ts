import { getRequestConfig } from 'next-intl/server'
import { cookies } from 'next/headers'
import { TIME_ZONE } from '@/lib/dates'
import { getUser } from '@/server/session'
import { defaultLocale, isLocale, LOCALE_COOKIE } from './config'

/** The choice made on this phone, else the one saved with the account, else Bahasa Indonesia. */
async function pickLocale() {
  const saved = (await cookies()).get(LOCALE_COOKIE)?.value
  if (isLocale(saved)) return saved
  return (await getUser())?.language ?? defaultLocale
}

export default getRequestConfig(async () => {
  const locale = await pickLocale()
  return {
    locale,
    timeZone: TIME_ZONE,
    messages: (await import(`../../messages/${locale}.json`)).default,
  }
})
