'use client'

import { Check, CircleCheck, Fuel, PartyPopper } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useOptimistic, useState, useTransition, type FormEvent } from 'react'
import { addDays, type IsoDate } from '@/lib/dates'
import { formatIdr, formatWholeNumber, parseIdr, parseWholeNumber, suggestedSaving } from '@/lib/money'
import { checkDailyLog, MAX_RIDES, type DailyLogInput } from '@/lib/savings'
import { useFreshDay } from '@/lib/use-fresh-day'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { Field, QuickAmounts } from './field'
import { FundSummary } from './fund-summary'
import { GearsCard } from './gears-card'
import { ReminderToggle } from './reminder-toggle'
import { ScreenshotReader } from './screenshot-reader'
import { SubmitArea } from './submit-area'

/** A day the driver can choose, with its name already in their language. */
type Day = { date: IsoDate; logged: boolean; weekday: string; written: string }

type Props = {
  day: IsoDate
  today: IsoDate
  days: Day[]
  saved?: DailyLogInput
  perRideIdr: number
  goalIdr: number
  canReadScreenshots: boolean
  /** Null when reminders are not set up. */
  pushKey: string | null
}

/** Give this a `key` of the day, so choosing another day starts a fresh form. */
export function LogForm({ day, today, days, saved, perRideIdr, goalIdr, canReadScreenshots, pushKey }: Props) {
  const t = useTranslations('Log')
  const common = useTranslations('Common')
  const errors = useTranslations('Errors')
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
  const [done, setDone] = useState<{
    savingIdr: number
    balanceIdr: number
    goalReached: boolean
    gears: { added: number; total: number }
  } | null>(null)
  useFreshDay(today, dirty)

  const rideCount = parseWholeNumber(rides)
  const suggestion = rideCount !== null && rideCount <= MAX_RIDES ? suggestedSaving(rideCount, perRideIdr) : null
  const saving = ownSaving ?? (suggestion === null ? '' : formatWholeNumber(suggestion))

  function chooseDay(next: IsoDate) {
    if (next === chosenDay) return
    startMoving(() => {
      setChosenDay(next)
      router.push(`/log?date=${next}`)
    })
  }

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
        gears: result.data.gears as { added: number; total: number },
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
    setFieldErrors(
      Object.fromEntries(known.filter((name) => fields.includes(name)).map((name) => [name, errors(name)])),
    )
    setFailure('check')
  }

  function dayLabel({ date, logged, written }: Day) {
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
      <>
        <section className="card grid gap-4" role="status">
          <div className="grid justify-items-center gap-2 text-center">
            <CircleCheck className="size-16 text-forest" />
            <h2 className="text-2xl font-extrabold text-forest">{t('doneTitle')}</h2>
            <p>{done.savingIdr > 0 ? t('doneSet', { amount: formatIdr(done.savingIdr) }) : t('doneNone')}</p>
          </div>
          <div className="rounded-2xl bg-forest p-4 text-white">
            <FundSummary ride balanceIdr={done.balanceIdr} goalIdr={goalIdr} />
          </div>
          {done.gears.added > 0 && <GearsCard {...done.gears} />}
          {done.goalReached && (
            <p className="flex items-center justify-center gap-2 font-bold text-forest">
              <PartyPopper className="size-6 text-gold-dark" />
              {t('goalReached')}
            </p>
          )}
          {done.goalReached ? (
            <Link href="/savings" className="btn btn-primary">
              {t('toNextGoal')}
            </Link>
          ) : (
            <Link href={`/expenses/new?category=fuel&date=${day}`} className="btn btn-primary">
              <Fuel className="size-5" />
              {t('addFuel')}
            </Link>
          )}
          <Link href="/home" className="btn btn-quiet">
            {t('toHome')}
          </Link>
          <button type="button" className="link justify-self-center" onClick={() => setDone(null)}>
            {t('edit')}
          </button>
        </section>
        {pushKey && <ReminderToggle onlyOffer publicKey={pushKey} />}
      </>
    )
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <fieldset className="grid gap-1.5" aria-describedby="day-chosen">
        <legend className="font-bold">{t('day')}</legend>
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {days.toReversed().map((option) => (
            <button
              key={option.date}
              type="button"
              aria-label={dayLabel(option)}
              aria-pressed={option.date === chosenDay}
              onClick={() => chooseDay(option.date)}
              className="grid min-h-16 content-center justify-items-center rounded-xl border-2 border-line bg-white text-xs text-muted aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-white"
            >
              {option.weekday}
              <span className="text-base font-extrabold">{Number(option.date.slice(8))}</span>
              {option.logged ? <Check className="size-3.5" strokeWidth={4} /> : <span className="h-3.5" />}
            </button>
          ))}
        </div>
        <p id="day-chosen" className="text-sm font-semibold text-forest">
          {dayLabel(days.find(({ date }) => date === chosenDay)!)}
        </p>
        <p role="status" className="text-sm text-muted empty:hidden">
          {moving && common('loading')}
        </p>
        {fieldErrors.date && <p className="text-sm text-danger">{fieldErrors.date}</p>}
      </fieldset>
      {canReadScreenshots && (
        <ScreenshotReader
          onFound={(found) => {
            const { rides: foundRides, earningsIdr } = found
            if (foundRides !== null) edit('rides', () => setRides(formatWholeNumber(foundRides)))
            if (earningsIdr !== null) edit('earningsIdr', () => setEarnings(formatWholeNumber(earningsIdr)))
          }}
        />
      )}
      <Field
        id="rides"
        label={t('rides')}
        error={fieldErrors.rides}
        numeric
        stepUpTo={MAX_RIDES}
        value={rides}
        onChange={(value) => edit('rides', () => setRides(value))}
      />
      <div className="grid gap-2">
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
        <QuickAmounts
          add
          amounts={[10_000, 50_000, 100_000]}
          onPick={(amount) =>
            edit('earningsIdr', () => setEarnings(formatWholeNumber((parseIdr(earnings) ?? 0) + amount)))
          }
        />
      </div>
      <div className="grid gap-1 rounded-2xl bg-lime-soft p-4">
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
