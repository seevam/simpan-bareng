export const locales = ['id', 'en'] as const
export type Locale = (typeof locales)[number]
export const defaultLocale: Locale = 'id'
export const LOCALE_COOKIE = 'locale'

export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale)
}
