'use client'

import { Minus, Plus } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { formatWholeNumber, parseIdr, parseWholeNumber } from '@/lib/money'

type Props = {
  id: string
  label: string
  hint?: string
  error?: string
  prefix?: string
  /** Shows the number keypad and adds thousands dots when the driver leaves the field. */
  numeric?: boolean
  /** Adds minus and plus buttons, up to this number. */
  stepUpTo?: number
  value: string
  onChange: (value: string) => void
}

export function Field({ id, label, hint, error, prefix, numeric, stepUpTo, value, onChange }: Props) {
  const t = useTranslations('Common')
  const input = useRef<HTMLInputElement>(null)
  // On a slow connection a driver can type before the scripts run. Pick that up once they do.
  useEffect(() => {
    const typed = input.current?.value
    if (typed !== undefined && typed !== value) onChange(typed)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the page becomes ready
  }, [])
  const step =
    'flex size-14 shrink-0 items-center justify-center rounded-2xl bg-forest-soft text-forest disabled:opacity-40'
  const count = parseWholeNumber(value)
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <div className="flex items-center gap-2">
        {stepUpTo !== undefined && (
          <button
            type="button"
            aria-label={t('less')}
            className={step}
            disabled={!count}
            onClick={() => onChange(formatWholeNumber((count ?? 1) - 1))}
          >
            <Minus />
          </button>
        )}
        <div className="field flex items-center gap-2">
          {prefix && <span className="font-bold text-muted">{prefix}</span>}
          <input
            ref={input}
            id={id}
            className={`min-h-13 w-full min-w-0 bg-transparent outline-none ${numeric ? 'text-xl font-bold' : ''} ${stepUpTo !== undefined ? 'text-center' : ''}`}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onBlur={() => {
              const number = numeric ? parseIdr(value) : null
              if (number !== null && formatWholeNumber(number) !== value) onChange(formatWholeNumber(number))
            }}
            inputMode={numeric ? 'numeric' : 'text'}
            autoComplete="off"
            aria-invalid={error !== undefined}
            aria-describedby={`${id}-hint`}
          />
        </div>
        {stepUpTo !== undefined && (
          <button
            type="button"
            aria-label={t('more')}
            className={step}
            disabled={count !== null && count >= stepUpTo}
            onClick={() => onChange(formatWholeNumber((count ?? 0) + 1))}
          >
            <Plus />
          </button>
        )}
      </div>
      <p id={`${id}-hint`} className={`text-sm empty:hidden ${error ? 'font-semibold text-danger' : 'text-muted'}`}>
        {error ?? hint}
      </p>
    </div>
  )
}

/** Amounts to tap instead of type. */
export function QuickAmounts({
  amounts,
  add,
  onPick,
}: {
  amounts: number[]
  add?: boolean
  onPick: (amount: number) => void
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {amounts.map((amount) => (
        <button
          key={amount}
          type="button"
          className="min-h-11 rounded-xl bg-forest-soft text-sm font-bold text-forest"
          onClick={() => onPick(amount)}
        >
          {add && '+'}
          {formatWholeNumber(amount)}
        </button>
      ))}
    </div>
  )
}
