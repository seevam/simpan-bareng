'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { parseWholeNumber } from '@/lib/money'
import { checkOdometer } from '@/lib/service'
import { useReady } from '@/lib/use-ready'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { Field } from './field'
import { SubmitArea } from './submit-area'

/** Corrects the estimate with the number on the speedometer. */
export function OdometerForm() {
  const t = useTranslations('Bike')
  const settings = useTranslations('Settings')
  const errors = useTranslations('Errors')
  const ready = useReady()
  const router = useRouter()
  const { sending, send } = useSend()
  const [moving, startMoving] = useTransition()
  const [open, setOpen] = useState(false)
  const [km, setKm] = useState('')
  const [bad, setBad] = useState(false)
  const [failure, setFailure] = useState<GeneralFailure | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setFailure(null)
    const odometerKm = checkOdometer({ odometerKm: parseWholeNumber(km) })
    if (odometerKm === null) return setBad(true)
    const result = await send('PUT', '/api/odometer', { odometerKm })
    if (!result.ok) return setFailure(generalFailure(result))
    startMoving(() => {
      setOpen(false)
      router.refresh()
    })
  }

  if (!open) {
    return (
      <button type="button" className="btn btn-lime" disabled={!ready} onClick={() => setOpen(true)}>
        {t('update')}
      </button>
    )
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-3 rounded-2xl bg-white p-4 text-ink">
      <Field
        id="odometerNow"
        label={settings('odometerKm')}
        hint={settings('odometerHint')}
        error={bad ? errors('odometerKm') : undefined}
        numeric
        value={km}
        onChange={(value) => {
          setKm(value)
          setBad(false)
        }}
      />
      <SubmitArea sending={sending || moving} failure={failure} label={t('saveKm')} />
    </form>
  )
}
