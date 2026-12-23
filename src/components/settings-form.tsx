'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { DEFAULT_PER_RIDE_IDR, formatWholeNumber, parseIdr, parseWholeNumber } from '@/lib/money'
import { bikeTypes, checkSettings, type SettingsField, type SettingsInput } from '@/lib/settings'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { Field } from './field'
import { SubmitArea } from './submit-area'

/** Used once at setup (no `initial`) and again in the profile. */
export function SettingsForm({ initial }: { initial?: SettingsInput }) {
  const t = useTranslations('Settings')
  const errors = useTranslations('Errors')
  const locale = useLocale()
  const router = useRouter()
  const { sending, send } = useSend()
  const [moving, startMoving] = useTransition()

  const [values, setValues] = useState({
    bikeModel: initial?.bikeModel ?? '',
    bikeType: initial?.bikeType ?? 'petrol',
    odometerKm: initial ? formatWholeNumber(initial.odometerKm) : '',
    goalIdr: initial ? formatWholeNumber(initial.goalIdr) : '',
    perRideIdr: formatWholeNumber(initial?.perRideIdr ?? DEFAULT_PER_RIDE_IDR),
  })
  const [badFields, setBadFields] = useState<string[]>([])
  const [failure, setFailure] = useState<GeneralFailure | 'check' | null>(null)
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
      startMoving(() => {
        if (!initial) router.replace('/home')
        router.refresh()
      })
    } else if (result.reason === 'invalid') {
      setBadFields(result.fields)
      setFailure('check')
    } else {
      setFailure(generalFailure(result))
    }
  }

  function field(name: Exclude<SettingsField, 'bikeType'>, hint: string, prefix?: string) {
    return (
      <Field
        id={name}
        label={t(name)}
        hint={hint}
        error={badFields.includes(name) ? errors(name) : undefined}
        prefix={prefix}
        numeric={name !== 'bikeModel'}
        value={values[name]}
        onChange={(value) => change(name, value)}
      />
    )
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      {field('bikeModel', t('bikeModelHint'))}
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
      {field('odometerKm', t('odometerHint'))}
      {field('goalIdr', t('goalHint'), 'Rp')}
      {field('perRideIdr', t('perRideHint'), 'Rp')}

      <SubmitArea
        sending={sending || (moving && !initial)}
        failure={failure}
        message={saved ? t('saved') : undefined}
        label={t(initial ? 'save' : 'start')}
      />
    </form>
  )
}
