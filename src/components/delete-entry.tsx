'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { generalFailure, useSend } from '@/lib/use-send'

export function DeleteEntry({ id }: { id: string }) {
  const t = useTranslations('Savings')
  const errors = useTranslations('Errors')
  const router = useRouter()
  const { sending, send } = useSend()
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setError(null)
    const result = await send('DELETE', `/api/savings/${id}`)
    // Not found: an earlier try got through and only its answer was lost.
    if (result.ok || result.reason === 'notFound') router.refresh()
    else setError(result.reason === 'insufficient' ? errors('cannotDelete') : errors(generalFailure(result)))
  }

  if (!asking) {
    return (
      <button type="button" className="min-h-11 text-sm font-semibold text-danger underline" onClick={() => setAsking(true)}>
        {t('delete')}
      </button>
    )
  }
  return (
    <div className="grid w-full gap-2">
      <p className="text-sm font-semibold">{t('confirmDelete')}</p>
      <p aria-live="polite" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-danger" disabled={sending} onClick={remove}>
          {t('yesDelete')}
        </button>
        <button type="button" className="btn btn-quiet" disabled={sending} onClick={() => setAsking(false)}>
          {t('cancel')}
        </button>
      </div>
    </div>
  )
}
