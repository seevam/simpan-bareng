'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { useReady } from '@/lib/use-ready'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { SignOutButton } from './sign-out-button'

export function ConsentActions() {
  const t = useTranslations('Consent')
  const errors = useTranslations('Errors')
  const common = useTranslations('Common')
  const ready = useReady()
  const router = useRouter()
  const { sending, send } = useSend()
  const [moving, startMoving] = useTransition()
  const busy = sending || moving
  const [failure, setFailure] = useState<GeneralFailure | null>(null)

  async function accept() {
    setFailure(null)
    const result = await send('POST', '/api/consent')
    if (result.ok) startMoving(() => router.refresh())
    else setFailure(generalFailure(result))
  }

  return (
    <div className="grid gap-3">
      <p aria-live="polite" className="text-sm font-semibold text-danger empty:hidden">
        {failure && errors(failure)}
      </p>
      <button type="button" className="btn btn-primary" disabled={!ready || busy} onClick={accept}>
        {!ready ? common('loading') : busy ? errors('working') : failure ? errors('retry') : t('accept')}
      </button>
      <SignOutButton>{t('decline')}</SignOutButton>
    </div>
  )
}
