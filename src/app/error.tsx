'use client'

import { useTranslations } from 'next-intl'

export default function ErrorPage() {
  const t = useTranslations('Problem')
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
      <h1 className="text-2xl font-extrabold text-forest">{t('errorTitle')}</h1>
      <p>{t('errorBody')}</p>
      <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
        {t('reload')}
      </button>
    </main>
  )
}
