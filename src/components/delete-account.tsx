'use client'

import { useClerk } from '@clerk/nextjs'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { useSend } from '@/lib/use-send'

export function DeleteAccount() {
  const t = useTranslations('Profile')
  const errors = useTranslations('Errors')
  const router = useRouter()
  const { signOut } = useClerk()
  const { sending, send } = useSend()
  const [asking, setAsking] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  async function remove() {
    setFailure(null)
    const result = await send('DELETE', '/api/account')
    if (!result.ok) {
      // An expired session means nothing was deleted, so say that instead of leaving quietly.
      setFailure(result.reason === 'signedOut' ? errors('signedOut') : t('deleteFailed'))
      return
    }
    setDone(true)
    // Signing out clears Clerk's cookies and leaves the page. It does nothing if Clerk's script
    // has not loaded, and can fail as the session is gone there, so leave anyway after a moment.
    setTimeout(() => router.replace('/'), 4_000)
    await signOut({ redirectUrl: '/' }).catch(() => {})
  }

  if (!asking) {
    return (
      <button type="button" className="btn btn-quiet text-danger" onClick={() => setAsking(true)}>
        {t('deleteStart')}
      </button>
    )
  }
  const busy = sending || done
  return (
    <section className="card grid gap-3" aria-labelledby="delete-title">
      <h2 id="delete-title" className="font-bold text-danger">
        {t('deleteTitle')}
      </h2>
      <p>{t('deleteBody')}</p>
      <p aria-live="polite" className="text-sm font-semibold text-danger empty:hidden">
        {failure}
      </p>
      <button type="button" className="btn btn-danger" disabled={busy} onClick={remove}>
        {busy ? t('deleting') : t('deleteConfirm')}
      </button>
      <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setAsking(false)}>
        {t('deleteCancel')}
      </button>
    </section>
  )
}
