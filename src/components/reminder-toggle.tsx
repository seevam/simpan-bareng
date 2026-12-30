'use client'

import { BellRing } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { currentSubscription, stopReminders } from '@/lib/browser-push'
import { generalFailure, useSend } from '@/lib/use-send'

type State = 'checking' | 'unsupported' | 'blocked' | 'off' | 'on'

/** Turns the evening reminder on or off for this browser. */
export function ReminderToggle({ publicKey, onlyOffer }: { publicKey: string; onlyOffer?: boolean }) {
  const t = useTranslations('Reminder')
  const errors = useTranslations('Errors')
  const { sending, send } = useSend()
  const [state, setState] = useState<State>('checking')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function check(): Promise<State> {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
        return 'unsupported'
      if (Notification.permission === 'denied') return 'blocked'
      return (await currentSubscription()) ? 'on' : 'off'
    }
    check().then(setState, () => setState('unsupported'))
  }, [])

  async function turnOn() {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return setState(permission === 'denied' ? 'blocked' : 'off')
    await navigator.serviceWorker.register('/sw.js')
    const registration = await navigator.serviceWorker.ready
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: publicKey,
    })
    const result = await send('POST', '/api/push', subscription.toJSON())
    if (result.ok) return setState('on')
    await subscription.unsubscribe()
    const reason = generalFailure(result)
    setError(reason === 'signedOut' ? errors(reason) : t('failed'))
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch {
      setError(t('failed'))
    } finally {
      setBusy(false)
    }
  }

  // Where it is only offered, stay out of the way unless it can be turned on right now.
  if (onlyOffer && state !== 'off') return null
  const waiting = busy || sending || state === 'checking'
  return (
    <section className="card grid gap-3">
      <div>
        <h2 className="section-title">{t('title')}</h2>
        <p className="text-sm text-muted">{t('body')}</p>
      </div>
      {state === 'unsupported' && <p className="text-sm font-semibold">{t('unsupported')}</p>}
      {state === 'blocked' && <p className="text-sm font-semibold">{t('blocked')}</p>}
      <p aria-live="polite" className="text-sm font-semibold text-danger empty:hidden">
        {error}
      </p>
      {state === 'on' ? (
        <>
          <p className="flex items-center gap-2 font-semibold text-forest" role="status">
            <BellRing className="size-5" />
            {t('on')}
          </p>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={waiting}
            onClick={() => run(async () => stopReminders().then(() => setState('off')))}
          >
            {t('turnOff')}
          </button>
        </>
      ) : (
        (state === 'off' || state === 'checking') && (
          <button type="button" className="btn btn-quiet" disabled={waiting} onClick={() => run(turnOn)}>
            <BellRing className="size-5" />
            {t('turnOn')}
          </button>
        )
      )}
    </section>
  )
}
