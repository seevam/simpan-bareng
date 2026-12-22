import { getTranslations } from 'next-intl/server'
import { LanguageSwitch } from '@/components/language-switch'

// The sign-up button arrives with accounts in step 2.
export default async function LandingPage() {
  const t = await getTranslations('Landing')
  const common = await getTranslations('Common')
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 py-4">
      <header className="flex items-center justify-between gap-2">
        <span className="text-lg font-extrabold text-forest">Freewheel</span>
        <LanguageSwitch />
      </header>
      <main className="flex flex-1 flex-col justify-center gap-4 py-10">
        <h1 className="text-3xl leading-tight font-extrabold text-balance text-forest">{t('promise')}</h1>
        <p className="text-muted">{t('body')}</p>
        <p className="font-semibold">{t('comingSoon')}</p>
      </main>
      <footer className="rounded-2xl bg-forest-soft px-4 py-3 text-sm text-forest">{common('notHoldingMoney')}</footer>
    </div>
  )
}
