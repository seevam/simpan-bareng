import { getLocale, getTranslations } from 'next-intl/server'
import { setLocale } from '@/i18n/actions'
import { locales } from '@/i18n/config'

const names = { id: 'Indonesia', en: 'English' }

export async function LanguageSwitch() {
  const current = await getLocale()
  const t = await getTranslations('Common')
  return (
    <form action={setLocale} role="group" aria-label={t('language')} className="flex gap-1">
      {locales.map((locale) => (
        <button
          key={locale}
          name="locale"
          value={locale}
          lang={locale}
          aria-pressed={locale === current}
          className="min-h-11 rounded-xl px-3 text-sm font-semibold text-forest aria-pressed:bg-forest aria-pressed:text-white"
        >
          {names[locale]}
        </button>
      ))}
    </form>
  )
}
