'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { generalFailure, useSend } from '@/lib/use-send'

type Props = {
  /** The API path of the record. */
  path: string
  question: string
  /** Where to go afterwards. Stays on the page if left out. */
  next?: string
}

export function DeleteRecord({ path, question, next }: Props) {
  const t = useTranslations('Common')
  const errors = useTranslations('Errors')
  const router = useRouter()
  const { sending, send } = useSend()
  const [moving, startMoving] = useTransition()
  const busy = sending || moving
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setError(null)
    const result = await send('DELETE', path)
    // Not found: an earlier try got through and only its answer was lost.
    if (result.ok || result.reason === 'notFound') {
      startMoving(() => {
        if (next) router.replace(next)
        router.refresh()
      })
    } else if (result.reason === 'insufficient') {
      setError(errors('cannotDelete'))
    } else {
      const reason = generalFailure(result)
      setError(errors(reason === 'signedOut' ? reason : 'notDeleted'))
    }
  }

  if (!asking) {
    return (
      <button
        type="button"
        className="min-h-11 text-sm font-semibold text-danger underline"
        onClick={() => setAsking(true)}
      >
        {t('delete')}
      </button>
    )
  }
  return (
    <div className="grid w-full gap-2">
      <p className="text-sm font-semibold">{question}</p>
      <p aria-live="polite" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
          {busy ? t('deleting') : t('yesDelete')}
        </button>
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setAsking(false)}>
          {t('cancel')}
        </button>
      </div>
    </div>
  )
}
