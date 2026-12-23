'use client'

import { useFormatter, useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useOptimistic, useState, useTransition, type FormEvent } from 'react'
import { addDays, toDbDate, type IsoDate } from '@/lib/dates'
import { formatIdr, formatWholeNumber, parseIdr, parseWholeNumber, suggestedSaving } from '@/lib/money'
import { checkDailyLog, MAX_RIDES, type DailyLogInput } from '@/lib/savings'
import { useFreshDay } from '@/lib/use-fresh-day'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { Field } from './field'
import { SubmitArea } from './submit-area'

type Props = {
  day: IsoDate
  today: IsoDate
  /** The days the driver can choose, and whether each has a log. */
  days: { date: IsoDate; logged: boolean }[]
  saved?: DailyLogInput
  perRideIdr: number
}

/** Give this a `key` of the day, so choosing another day starts a fresh form. */
export function LogForm({ day, today, days, saved, perRideIdr }: Props) {
  const t = useTranslations('Log')
  const common = useTranslations('Common')
  const errors = useTranslations('Errors')
  const format = useFormatter()
  const router = useRouter()
  const { sending, send } = useSend()
  // Shows the chosen day at once, while its log is still loading.
  const [moving, startMoving] = useTransition()
  const [chosenDay, setChosenDay] = useOptimistic(day)

  const [rides, setRides] = useState(saved ? formatWholeNumber(saved.rides) : '')
  const [earnings, setEarnings] = useState(saved ? formatWholeNumber(saved.earningsIdr) : '')
  // Null follows the suggestion. It becomes text once the driver chooses their own amount.
  const [ownSaving, setOwnSaving] = useState(
    saved && saved.savingIdr !== suggestedSaving(saved.rides, perRideIdr) ? formatWholeNumber(saved.savingIdr) : null,
  )
  const [dirty, setDirty] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<GeneralFailure | 'check' | null>(null)
  const [done, setDone] = useState<{ savingIdr: number; balanceIdr: number; goalReached: boolean } | null>(null)
  useFreshDay(today, dirty)

  const rideCount = parseWholeNumber(rides)
  const suggestion = rideCount !== null && rideCount <= MAX_RIDES ? suggestedSaving(rideCount, perRideIdr) : null
  const saving = ownSaving ?? (suggestion === null ? '' : formatWholeNumber(suggestion))

  function edit(field: string, apply: () => void) {
    apply()
    setDirty(true)
    setFieldErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => name !== field)))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    // Never save what was typed for one day while another is loading.
    if (sending || moving) return
    setFailure(null)
    const checked = checkDailyLog({
      rides: rideCount,
      earningsIdr: parseIdr(earnings),
      savingIdr: parseIdr(saving),
    })
    if (!checked.ok) return showBadFields(checked.fields)

    const result = await send('PUT', `/api/logs/${day}`, checked.data)
    if (result.ok) {
      setDirty(false)
      setDone({
        savingIdr: checked.data.savingIdr,
        balanceIdr: Number(result.data.balanceIdr),
        goalReached: result.data.goalReached === true,
      })
      router.refresh()
    } else if (result.reason === 'invalid') {
      showBadFields(result.fields)
    } else if (result.reason === 'insufficient') {
      const least = formatIdr(checked.data.savingIdr + result.shortfallIdr)
      setFieldErrors({ savingIdr: errors('logTooLow', { amount: least }) })
      setFailure('check')
    } else {
      setFailure(generalFailure(result))
    }
  }

  function showBadFields(fields: string[]) {
    const known = ['rides', 'earningsIdr', 'savingIdr', 'date'] as const
    setFieldErrors(Object.fromEntries(known.filter((name) => fields.includes(name)).map((name) => [name, errors(name)])))
    setFailure('check')
  }

  function dayLabel({ date, logged }: { date: IsoDate; logged: boolean }) {
    const written = format.dateTime(toDbDate(date), { weekday: 'long', day: 'numeric', month: 'short' })
    const label =
      date === today
        ? t('today', { date: written })
        : date === addDays(today, -1)
          ? t('yesterday', { date: written })
          : written
    return logged ? t('logged', { day: label }) : label
  }

  if (done) {
    return (
      <section className="card grid gap-3" role="status">
        <h2 className="text-xl font-extrabold text-forest">{t('doneTitle')}</h2>
        <p>{done.savingIdr > 0 ? t('doneSet', { amount: formatIdr(done.savingIdr) }) : t('doneNone')}</p>
        <p className="font-semibold">{t('balance', { amount: formatIdr(done.balanceIdr) })}</p>
        {done.goalReached && <p className="font-bold text-forest">{t('goalReached')}</p>}
        <Link href="/savings" className="btn btn-primary">
          {t(done.goalReached ? 'toNextGoal' : 'toSavings')}
        </Link>
        <button type="button" className="btn btn-quiet" onClick={() => setDone(null)}>
          {t('edit')}
        </button>
      </section>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <div className="grid gap-1.5">
        <label htmlFor="day" className="text-sm font-semibold">
          {t('day')}
        </label>
        <select
          id="day"
          className="field"
          value={chosenDay}
          onChange={(event) => {
            const next = event.target.value
            startMoving(() => {
              setChosenDay(next)
              router.push(`/log?date=${next}`)
            })
          }}
          aria-invalid={fieldErrors.date !== undefined}
        >
          {days.map((option) => (
            <option key={option.date} value={option.date}>
              {dayLabel(option)}
            </option>
          ))}
        </select>
        <p role="status" className="text-sm text-muted empty:hidden">
          {moving && common('loading')}
        </p>
        {fieldErrors.date && <p className="text-sm text-danger">{fieldErrors.date}</p>}
      </div>
      <Field
        id="rides"
        label={t('rides')}
        error={fieldErrors.rides}
        numeric
        value={rides}
        onChange={(value) => edit('rides', () => setRides(value))}
      />
      <Field
        id="earningsIdr"
        label={t('earningsIdr')}
        hint={t('earningsHint')}
        error={fieldErrors.earningsIdr}
        prefix="Rp"
        numeric
        value={earnings}
        onChange={(value) => edit('earningsIdr', () => setEarnings(value))}
      />
      <div className="grid gap-1">
        <Field
          id="savingIdr"
          label={t('savingIdr')}
          hint={
            suggestion === null
              ? t('savingHint')
              : t('suggestion', {
                  rides: rideCount ?? 0,
                  perRide: formatIdr(perRideIdr),
                  amount: formatIdr(suggestion),
                })
          }
          error={fieldErrors.savingIdr}
          prefix="Rp"
          numeric
          value={saving}
          onChange={(value) => edit('savingIdr', () => setOwnSaving(value))}
        />
        {ownSaving !== null && suggestion !== null && parseIdr(ownSaving) !== suggestion && (
          <button
            type="button"
            className="min-h-11 justify-self-start font-bold text-forest underline"
            onClick={() => edit('savingIdr', () => setOwnSaving(null))}
          >
            {t('useSuggestion')}
          </button>
        )}
      </div>
      <SubmitArea sending={sending} disabled={moving} failure={failure} label={t(saved ? 'update' : 'save')} />
    </form>
  )
}
