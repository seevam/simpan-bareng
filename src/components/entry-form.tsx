'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { addDays, type IsoDate } from '@/lib/dates'
import { formatIdr, parseIdr } from '@/lib/money'
import { newId } from '@/lib/new-id'
import { checkSavingsEntry, ENTRY_BACKFILL_DAYS } from '@/lib/savings'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { Field } from './field'
import { SubmitArea } from './submit-area'

type EntryType = 'add' | 'use'

/** Two buttons that open a short form for money added or used outside a daily log. */
export function EntryActions({ balanceIdr, today }: { balanceIdr: number; today: IsoDate }) {
  const t = useTranslations('Savings')
  const [open, setOpen] = useState<EntryType | null>(null)
  if (open) return <EntryForm type={open} balanceIdr={balanceIdr} today={today} onClose={() => setOpen(null)} />
  return (
    <div className="grid gap-3">
      <button type="button" className="btn btn-primary" onClick={() => setOpen('add')}>
        {t('add')}
      </button>
      <button type="button" className="btn btn-quiet" onClick={() => setOpen('use')}>
        {t('use')}
      </button>
    </div>
  )
}

function EntryForm(props: { type: EntryType; balanceIdr: number; today: IsoDate; onClose: () => void }) {
  const { type, balanceIdr, today, onClose } = props
  const t = useTranslations('Savings')
  const errors = useTranslations('Errors')
  const router = useRouter()
  const { sending, send } = useSend()
  // One id for the life of the form: if a save got through but its answer was lost, trying
  // again changes that same entry.
  const [id] = useState(newId)
  const [amount, setAmount] = useState('')
  const [entryDate, setEntryDate] = useState(today)
  const [fieldErrors, setFieldErrors] = useState<{ amountIdr?: string; entryDate?: string }>({})
  const [failure, setFailure] = useState<GeneralFailure | 'check' | null>(null)

  function close() {
    onClose()
    // On cancel too: a save that seemed to fail may have got through, and the driver should see it.
    router.refresh()
  }

  function showBadFields(fields: string[]) {
    setFieldErrors({
      amountIdr: fields.includes('amountIdr') ? errors('amountIdr') : undefined,
      entryDate: fields.includes('entryDate') ? errors('entryDate') : undefined,
    })
    setFailure('check')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setFailure(null)
    const checked = checkSavingsEntry({ id, type, amountIdr: parseIdr(amount), entryDate })
    if (!checked.ok) return showBadFields(checked.fields)

    const result = await send('POST', '/api/savings', checked.data)
    if (result.ok) {
      close()
    } else if (result.reason === 'invalid') {
      showBadFields(result.fields)
    } else if (result.reason === 'insufficient') {
      const most = formatIdr(Math.max(0, checked.data.amountIdr - result.shortfallIdr))
      setFieldErrors({ amountIdr: errors('useTooHigh', { amount: most }) })
      setFailure('check')
    } else {
      setFailure(generalFailure(result))
    }
  }

  return (
    <form onSubmit={submit} noValidate className="card grid gap-4">
      <h2 className="text-lg font-extrabold text-forest">{t(type)}</h2>
      <Field
        id="amountIdr"
        label={t('amountIdr')}
        hint={type === 'use' ? t('useHint', { amount: formatIdr(balanceIdr) }) : t('addHint')}
        error={fieldErrors.amountIdr}
        prefix="Rp"
        numeric
        value={amount}
        onChange={(value) => {
          setAmount(value)
          setFieldErrors((current) => ({ ...current, amountIdr: undefined }))
        }}
      />
      <div className="grid gap-1.5">
        <label htmlFor="entryDate" className="text-sm font-semibold">
          {t('entryDate')}
        </label>
        <input
          id="entryDate"
          type="date"
          className="field"
          min={addDays(today, -ENTRY_BACKFILL_DAYS)}
          max={today}
          value={entryDate}
          onChange={(event) => {
            setEntryDate(event.target.value)
            setFieldErrors((current) => ({ ...current, entryDate: undefined }))
          }}
          aria-invalid={fieldErrors.entryDate !== undefined}
        />
        {fieldErrors.entryDate && <p className="text-sm text-danger">{fieldErrors.entryDate}</p>}
      </div>
      <SubmitArea sending={sending} failure={failure} label={t('save')} />
      <button type="button" className="btn btn-quiet" disabled={sending} onClick={close}>
        {t('cancel')}
      </button>
    </form>
  )
}
