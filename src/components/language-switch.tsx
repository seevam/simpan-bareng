import { getLocale, getTranslations } from 'next-intl/server'
import { setLocale } from '@/i18n/actions'
import { locales } from '@/i18n/config'

const names = { id: 'Bahasa Indonesia', en: 'English' }

export async function LanguageSwitch() {
  const current = await getLocale()
  const t = await getTranslations('Common')
  return (
    <form action={setLocale} role="group" aria-label={t('language')} className="flex rounded-full bg-white/15">
      {locales.map((locale) => (
        <button
          key={locale}
          name="locale"
          value={locale}
          lang={locale}
          aria-label={names[locale]}
          aria-pressed={locale === current}
          className="min-h-11 min-w-12 rounded-full px-3 text-sm font-bold aria-pressed:bg-white aria-pressed:text-forest"
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </form>
  )
}
