'use client'

import { BatteryCharging, Fuel } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { DEFAULT_PER_RIDE_IDR, formatWholeNumber, parseIdr, parseWholeNumber } from '@/lib/money'
import { bikeTypes, checkSettings, type SettingsField, type SettingsInput } from '@/lib/settings'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { useReady } from '@/lib/use-ready'
import { Field, QuickAmounts } from './field'
import { SubmitArea } from './submit-area'

/** Used once at setup (no `initial`) and again in the profile. */
export function SettingsForm({ initial, next = '/home' }: { initial?: SettingsInput; next?: string }) {
  const t = useTranslations('Settings')
  const errors = useTranslations('Errors')
  const ready = useReady()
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
        if (!initial) router.replace(next)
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
      <section className="card grid gap-5">
        <h2 className="text-lg font-extrabold text-forest">{t('bikeSection')}</h2>
        {field('bikeModel', t('bikeModelHint'))}
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 font-bold">{t('bikeType')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {bikeTypes.map((type) => (
              <label key={type} className="choice">
                <input
                  type="radio"
                  disabled={!ready}
                  name="bikeType"
                  value={type}
                  checked={values.bikeType === type}
                  onChange={() => change('bikeType', type)}
                  className="sr-only"
                />
                {type === 'petrol' ? <Fuel className="size-5" /> : <BatteryCharging className="size-5" />}
                {t(type)}
              </label>
            ))}
          </div>
        </fieldset>
        {field('odometerKm', t('odometerHint'))}
      </section>
      <section className="card grid gap-5">
        <h2 className="text-lg font-extrabold text-forest">{t('goalSection')}</h2>
        <div className="grid gap-2">
          {field('goalIdr', t('goalHint'), 'Rp')}
          <QuickAmounts
            amounts={[500_000, 1_000_000, 2_000_000]}
            onPick={(amount) => change('goalIdr', formatWholeNumber(amount))}
          />
        </div>
        {field('perRideIdr', t('perRideHint'), 'Rp')}
      </section>

      <SubmitArea
        sending={sending || (moving && !initial)}
        failure={failure}
        message={saved ? t('saved') : undefined}
        label={t(initial ? 'save' : 'start')}
      />
    </form>
  )
}
