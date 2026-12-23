'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import type { GeneralFailure } from '@/lib/use-send'

type Props = {
  sending: boolean
  disabled?: boolean
  /** 'check' points the driver at the marked fields. */
  failure: GeneralFailure | 'check' | null
  /** Good news to show above the button. */
  message?: string
  label: string
}

/** The bottom of every form: what happened, and the button to save or try again. */
export function SubmitArea({ sending, disabled, failure, message, label }: Props) {
  const t = useTranslations('Errors')
  return (
    <div className="grid gap-3">
      <div aria-live="polite" className="empty:hidden">
        {failure && <p className="text-sm font-semibold text-danger">{t(failure)}</p>}
        {!failure && message && <p className="text-sm font-semibold text-forest">{message}</p>}
      </div>
      {failure === 'signedOut' ? (
        <Link href="/sign-in" className="btn btn-primary">
          {t('signInAgain')}
        </Link>
      ) : (
        <button className="btn btn-primary" disabled={sending || disabled}>
          {sending ? t('working') : failure === 'connection' || failure === 'server' ? t('retry') : label}
        </button>
      )}
    </div>
  )
}
