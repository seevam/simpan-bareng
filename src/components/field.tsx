'use client'

import { formatWholeNumber, parseIdr } from '@/lib/money'

type Props = {
  id: string
  label: string
  hint?: string
  error?: string
  prefix?: string
  /** Shows the number keypad and adds thousands dots when the driver leaves the field. */
  numeric?: boolean
  value: string
  onChange: (value: string) => void
}

export function Field({ id, label, hint, error, prefix, numeric, value, onChange }: Props) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div className="flex items-center gap-2">
        {prefix && <span className="font-semibold text-muted">{prefix}</span>}
        <input
          id={id}
          className="field"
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
      <p id={`${id}-hint`} className={`text-sm empty:hidden ${error ? 'text-danger' : 'text-muted'}`}>
        {error ?? hint}
      </p>
    </div>
  )
}
