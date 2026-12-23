'use client'

import { useReady } from '@/lib/use-ready'
import { addDays, RECORD_BACKFILL_DAYS, type IsoDate } from '@/lib/dates'

type Props = {
  id: string
  label: string
  error?: string
  today: IsoDate
  value: string
  onChange: (value: string) => void
}

export function DateField({ id, label, error, today, value, onChange }: Props) {
  const ready = useReady()
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <input
        id={id}
        type="date"
        disabled={!ready}
        className="field"
        min={addDays(today, -RECORD_BACKFILL_DAYS)}
        max={today}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={error !== undefined}
        aria-describedby={`${id}-hint`}
      />
      <p id={`${id}-hint`} className="text-sm text-danger empty:hidden">
        {error}
      </p>
    </div>
  )
}
