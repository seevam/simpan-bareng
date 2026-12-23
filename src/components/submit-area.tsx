'use client'

import { CircleAlert, CircleCheck } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useReady } from '@/lib/use-ready'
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
  const common = useTranslations('Common')
  const ready = useReady()
  return (
    <div className="grid gap-3">
      <div aria-live="polite" className="empty:hidden">
        {failure && (
          <p className="flex items-center gap-2 rounded-xl bg-danger/8 p-3 text-sm font-semibold text-danger">
            <CircleAlert className="size-5 shrink-0" />
            {t(failure)}
          </p>
        )}
        {!failure && message && (
          <p className="flex items-center gap-2 rounded-xl bg-forest-soft p-3 text-sm font-semibold text-forest">
            <CircleCheck className="size-5 shrink-0" />
            {message}
          </p>
        )}
      </div>
      {failure === 'signedOut' ? (
        <Link href="/sign-in" className="btn btn-primary">
          {t('signInAgain')}
        </Link>
      ) : (
        <button className="btn btn-primary" disabled={!ready || sending || disabled}>
          {!ready
            ? common('loading')
            : sending
              ? t('working')
              : failure === 'connection' || failure === 'server'
                ? t('retry')
                : label}
        </button>
      )}
    </div>
  )
}
