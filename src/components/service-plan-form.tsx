'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { formatWholeNumber, parseWholeNumber } from '@/lib/money'
import { checkServicePlan, type ServiceStatus } from '@/lib/service'
import { MAX_ODOMETER_KM } from '@/lib/settings'
import { useReady } from '@/lib/use-ready'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { Field } from './field'
import { SubmitArea } from './submit-area'

/** Under each service: record it as done, or change when it was last done and how often it is due. */
export function ServicePlanForm({ status, name }: { status: ServiceStatus; name: string }) {
  const t = useTranslations('Service')
  const errors = useTranslations('Errors')
  const common = useTranslations('Common')
  const ready = useReady()
  const router = useRouter()
  const { sending, send } = useSend()
  const [moving, startMoving] = useTransition()
  const [open, setOpen] = useState(false)
  const [interval, setInterval] = useState(formatWholeNumber(status.intervalKm))
  const [done, setDone] = useState(status.doneKm === null ? '' : formatWholeNumber(status.doneKm))
  const [badFields, setBadFields] = useState<string[]>([])
  const [failure, setFailure] = useState<GeneralFailure | 'check' | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setFailure(null)
    // The server knows how far the bike has really gone, and refuses a number beyond that.
    const checked = checkServicePlan(
      { intervalKm: parseWholeNumber(interval), doneKm: done.trim() ? (parseWholeNumber(done) ?? NaN) : null },
      MAX_ODOMETER_KM,
    )
    const result = checked.ok ? await send('PUT', `/api/services/${status.item}`, checked.data) : null
    if (result?.ok) {
      startMoving(() => {
        setOpen(false)
        router.refresh()
      })
    } else if (!checked.ok || (result && 'fields' in result)) {
      setBadFields(checked.ok ? (result as { fields: string[] }).fields : checked.fields)
      setFailure('check')
    } else if (result) {
      setFailure(generalFailure(result))
    }
  }

  if (!open) {
    return (
      <div className="flex flex-wrap gap-x-5">
        <Link href={`/expenses/new?item=${status.item}`} className="link" aria-label={`${t('justDone')}: ${name}`}>
          {t('justDone')}
        </Link>
        <button
          type="button"
          className="link"
          disabled={!ready}
          aria-label={`${t(status.doneKm === null ? 'setDone' : 'change')}: ${name}`}
          onClick={() => setOpen(true)}
        >
          {t(status.doneKm === null ? 'setDone' : 'change')}
        </button>
      </div>
    )
  }
  return (
    <form onSubmit={submit} noValidate className="card mt-2 grid gap-4">
      <Field
        id={`${status.item}-done`}
        label={t('doneKm')}
        hint={t('doneHint')}
        error={badFields.includes('doneKm') ? errors('doneKm') : undefined}
        numeric
        value={done}
        onChange={(value) => {
          setDone(value)
          setBadFields((current) => current.filter((field) => field !== 'doneKm'))
        }}
      />
      <Field
        id={`${status.item}-interval`}
        label={t('intervalKm')}
        hint={t('intervalHint')}
        error={badFields.includes('intervalKm') ? errors('intervalKm') : undefined}
        numeric
        value={interval}
        onChange={(value) => {
          setInterval(value)
          setBadFields((current) => current.filter((field) => field !== 'intervalKm'))
        }}
      />
      <SubmitArea sending={sending || moving} failure={failure} label={t('save')} />
      <button type="button" className="btn btn-quiet" disabled={sending} onClick={() => setOpen(false)}>
        {common('cancel')}
      </button>
    </form>
  )
}
