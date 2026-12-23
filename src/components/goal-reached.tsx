'use client'

import { PartyPopper } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { formatIdr, parseIdr } from '@/lib/money'
import type { SettingsInput } from '@/lib/settings'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { Field } from './field'
import { SubmitArea } from './submit-area'

/** Shown while the balance covers the goal. The balance carries over to the next goal. */
export function GoalReached({ settings, balanceIdr }: { settings: SettingsInput; balanceIdr: number }) {
  const t = useTranslations('Savings')
  const errors = useTranslations('Errors')
  const locale = useLocale()
  const router = useRouter()
  const { sending, send } = useSend()
  const [moving, startMoving] = useTransition()
  const [goal, setGoal] = useState('')
  const [bad, setBad] = useState(false)
  const [failure, setFailure] = useState<GeneralFailure | null>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setFailure(null)
    const goalIdr = parseIdr(goal)
    if (goalIdr === null || goalIdr <= balanceIdr) {
      setBad(true)
      return
    }
    const result = await send('PUT', '/api/settings', { ...settings, goalIdr, language: locale })
    if (result.ok) startMoving(() => router.refresh())
    else setFailure(generalFailure(result))
  }

  return (
    <form onSubmit={submit} noValidate className="card grid gap-3 border-gold bg-gold-soft">
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-forest">
        <PartyPopper className="size-6 text-gold-dark" />
        {t('goalTitle')}
      </h2>
      <p>{t('goalBody', { goal: formatIdr(settings.goalIdr) })}</p>
      <Field
        id="nextGoal"
        label={t('nextGoal')}
        error={bad ? errors('nextGoal') : undefined}
        prefix="Rp"
        numeric
        value={goal}
        onChange={(value) => {
          setGoal(value)
          setBad(false)
        }}
      />
      <SubmitArea sending={sending || moving} failure={failure} label={t('saveGoal')} />
    </form>
  )
}
