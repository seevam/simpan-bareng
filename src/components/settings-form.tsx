'use client'

import { useLocale, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { DEFAULT_PER_RIDE_IDR, formatWholeNumber, parseIdr, parseWholeNumber } from '@/lib/money'
import { bikeTypes, checkSettings, type SettingsField, type SettingsInput } from '@/lib/settings'
import { useSend } from '@/lib/use-send'

type Failure = 'connection' | 'server' | 'signedOut' | 'check'

/** Used once at setup (no `initial`) and again in the profile. */
export function SettingsForm({ initial }: { initial?: SettingsInput }) {
  const t = useTranslations('Settings')
  const errors = useTranslations('Errors')
  const locale = useLocale()
  const router = useRouter()
  const { sending, send } = useSend()

  const [values, setValues] = useState({
    bikeModel: initial?.bikeModel ?? '',
    bikeType: initial?.bikeType ?? 'petrol',
    odometerKm: initial ? formatWholeNumber(initial.odometerKm) : '',
    goalIdr: initial ? formatWholeNumber(initial.goalIdr) : '',
    perRideIdr: formatWholeNumber(initial?.perRideIdr ?? DEFAULT_PER_RIDE_IDR),
  })
  const [badFields, setBadFields] = useState<string[]>([])
  const [failure, setFailure] = useState<Failure | null>(null)
  const [saved, setSaved] = useState(false)

  function change(field: SettingsField, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setBadFields((current) => current.filter((name) => name !== field))
    setSaved(false)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setSaved(false)
    setFailure(null)
    const checked = checkSettings({
      ...values,
      odometerKm: parseWholeNumber(values.odometerKm),
      goalIdr: parseIdr(values.goalIdr),
      perRideIdr: parseIdr(values.perRideIdr),
    })
    if (!checked.ok) {
      setBadFields(checked.fields)
      setFailure('check')
      return
    }
    const result = await send('PUT', '/api/settings', { ...checked.data, language: locale })
    if (result.ok) {
      if (initial) setSaved(true)
      else router.replace('/home')
      router.refresh()
    } else if (result.reason === 'invalid') {
      setBadFields(result.fields)
      setFailure('check')
    } else {
      setFailure(result.reason)
    }
  }

  function textField(field: Exclude<SettingsField, 'bikeType'>, hint: string, options?: { prefix?: string }) {
    const bad = badFields.includes(field)
    const numeric = field !== 'bikeModel'
    return (
      <div className="grid gap-1.5">
        <label htmlFor={field} className="text-sm font-semibold">
          {t(field)}
        </label>
        <div className="flex items-center gap-2">
          {options?.prefix && <span className="font-semibold text-muted">{options.prefix}</span>}
          <input
            id={field}
            className="field"
            value={values[field]}
            onChange={(event) => change(field, event.target.value)}
            onBlur={() => {
              const number = numeric ? parseIdr(values[field]) : null
              if (number !== null) setValues((current) => ({ ...current, [field]: formatWholeNumber(number) }))
            }}
            inputMode={numeric ? 'numeric' : 'text'}
            autoComplete="off"
            aria-invalid={bad}
            aria-describedby={`${field}-hint`}
          />
        </div>
        <p id={`${field}-hint`} className={`text-sm ${bad ? 'text-danger' : 'text-muted'}`}>
          {bad ? errors(field) : hint}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      {textField('bikeModel', t('bikeModelHint'))}
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold">{t('bikeType')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {bikeTypes.map((type) => (
            <label
              key={type}
              className="flex min-h-12 items-center gap-2 rounded-xl border border-line bg-white px-3 has-checked:border-forest has-checked:bg-forest-soft"
            >
              <input
                type="radio"
                name="bikeType"
                value={type}
                checked={values.bikeType === type}
                onChange={() => change('bikeType', type)}
                className="accent-forest"
              />
              {t(type)}
            </label>
          ))}
        </div>
      </fieldset>
      {textField('odometerKm', t('odometerHint'))}
      {textField('goalIdr', t('goalHint'), { prefix: 'Rp' })}
      {textField('perRideIdr', t('perRideHint'), { prefix: 'Rp' })}

      <div aria-live="polite">
        {failure && <p className="text-sm font-semibold text-danger">{errors(failure)}</p>}
        {saved && <p className="text-sm font-semibold text-forest">{t('saved')}</p>}
      </div>
      {failure === 'signedOut' ? (
        <Link href="/sign-in" className="btn btn-primary">
          {errors('signInAgain')}
        </Link>
      ) : (
        <button className="btn btn-primary" disabled={sending}>
          {sending
            ? errors('working')
            : failure === 'connection' || failure === 'server'
              ? errors('retry')
              : t(initial ? 'save' : 'start')}
        </button>
      )}
    </form>
  )
}
