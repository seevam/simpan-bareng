'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { monthOf, type IsoDate } from '@/lib/dates'
import { canUseFund, checkExpense, expenseCategories, type ExpenseField, type ExpenseInput } from '@/lib/expenses'
import { formatIdr, formatWholeNumber, parseIdr, parseWholeNumber } from '@/lib/money'
import { itemsFor, type ServiceItem } from '@/lib/service'
import type { BikeType } from '@/lib/settings'
import { newId } from '@/lib/new-id'
import { useFreshDay } from '@/lib/use-fresh-day'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { DateField } from './date-field'
import { useReady } from '@/lib/use-ready'
import { Field } from './field'
import { categoryIcons, serviceIcons } from './icons'
import { SubmitArea } from './submit-area'

type Props = {
  today: IsoDate
  /** What this expense can take from the fund: the balance, plus what it already took. */
  availableIdr: number
  saved?: ExpenseInput
  /** For a new cost opened from elsewhere in the app. */
  start?: { category?: ExpenseInput['category']; serviceItem?: ServiceItem; expenseDate?: IsoDate }
  bikeType: BikeType
  /** What other drivers usually paid, for the services where enough of them recorded it. */
  prices: Partial<Record<ServiceItem, { low: number; high: number; drivers: number }>>
}

const detailFields = ['repairType', 'shopName', 'odometerKm', 'note'] as const

/** Give this a `key` of today, so a page left open overnight starts again on the new day. */
export function ExpenseForm({ today, availableIdr, saved, start, bikeType, prices }: Props) {
  const t = useTranslations('Expenses')
  const errors = useTranslations('Errors')
  const service = useTranslations('Service')
  const ready = useReady()
  const router = useRouter()
  const { sending, send } = useSend()
  const [moving, startMoving] = useTransition()
  // One id for the life of the form: trying again after a lost answer changes that same expense.
  const [id] = useState(() => saved?.id ?? newId())
  const [values, setValues] = useState({
    category: saved?.category ?? start?.category ?? 'repair',
    amountIdr: saved ? formatWholeNumber(saved.amountIdr) : '',
    expenseDate: saved?.expenseDate ?? start?.expenseDate ?? today,
    serviceItem: saved?.serviceItem ?? start?.serviceItem ?? null,
    fromFundIdr: saved?.fromFundIdr ? formatWholeNumber(saved.fromFundIdr) : '',
    repairType: saved?.repairType ?? '',
    shopName: saved?.shopName ?? '',
    odometerKm: saved && saved.odometerKm !== null ? formatWholeNumber(saved.odometerKm) : '',
    note: saved?.note ?? '',
  })
  const [showDetails, setShowDetails] = useState(detailFields.some((name) => values[name] !== ''))
  const [dirty, setDirty] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({})
  const [failure, setFailure] = useState<GeneralFailure | 'check' | null>(null)
  useFreshDay(today, dirty)

  const amount = parseIdr(values.amountIdr)
  const price = canUseFund(values.category) && values.serviceItem ? prices[values.serviceItem] : undefined
  const showFund = canUseFund(values.category) && availableIdr > 0
  const mostFromFund = Math.min(availableIdr, amount ?? 0)

  function change<Name extends keyof typeof values>(name: Name, value: (typeof values)[Name]) {
    setValues((current) => ({ ...current, [name]: value }))
    setDirty(true)
    setFieldErrors((current) => ({
      ...current,
      [name]: undefined,
      // How much may come from the fund depends on the amount.
      ...(name === 'amountIdr' && { fromFundIdr: undefined }),
    }))
  }

  function showBadFields(fields: ExpenseField[] | string[]) {
    const known = ['category', 'amountIdr', 'expenseDate', 'fromFundIdr', ...detailFields] as const
    const bad = known.filter((name) => (fields as string[]).includes(name))
    setFieldErrors(
      Object.fromEntries(
        bad.map((name) => [
          name,
          errors(name === 'amountIdr' ? 'expenseAmount' : name === 'expenseDate' ? 'entryDate' : name),
        ]),
      ),
    )
    if (detailFields.some((name) => (bad as string[]).includes(name))) setShowDetails(true)
    setFailure('check')
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setFailure(null)
    const checked = checkExpense({
      ...values,
      id,
      amountIdr: amount,
      // NaN marks text that is not a number, which an empty optional field is not.
      fromFundIdr: showFund && values.fromFundIdr.trim() ? (parseIdr(values.fromFundIdr) ?? NaN) : 0,
      odometerKm: values.odometerKm.trim() ? (parseWholeNumber(values.odometerKm) ?? NaN) : null,
    })
    if (!checked.ok) return showBadFields(checked.fields)

    const result = await (saved
      ? send('PATCH', `/api/expenses/${id}`, checked.data)
      : send('POST', '/api/expenses', checked.data))
    if (result.ok) {
      startMoving(() => {
        router.push(`/expenses?month=${monthOf(checked.data.expenseDate)}`)
        router.refresh()
      })
    } else if (result.reason === 'invalid') {
      showBadFields(result.fields)
    } else if (result.reason === 'insufficient') {
      const most = formatIdr(Math.max(0, checked.data.fromFundIdr - result.shortfallIdr))
      setFieldErrors({ fromFundIdr: errors('useTooHigh', { amount: most }) })
      setFailure('check')
    } else {
      setFailure(generalFailure(result))
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 font-bold">{t('category')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {expenseCategories.map((category) => {
            const Icon = categoryIcons[category]
            return (
              <label key={category} className="choice">
                <input
                  type="radio"
                  disabled={!ready}
                  name="category"
                  value={category}
                  checked={values.category === category}
                  onChange={() => change('category', category)}
                  className="sr-only"
                />
                <Icon className="size-5 shrink-0" />
                {t(category)}
              </label>
            )
          })}
        </div>
      </fieldset>
      {canUseFund(values.category) && (
        <fieldset className="grid gap-1.5">
          <legend className="font-bold">{t('serviceItem')}</legend>
          <p className="text-sm text-muted">{t('serviceItemHint')}</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {/* An item saved before the bike type changed stays visible. */}
            {[...new Set([...itemsFor(bikeType), ...(saved?.serviceItem ? [saved.serviceItem] : [])])].map((item) => {
              const Icon = serviceIcons[item]
              const chosen = values.serviceItem === item
              return (
                <button
                  key={item}
                  type="button"
                  disabled={!ready}
                  aria-pressed={chosen}
                  onClick={() => change('serviceItem', chosen ? null : item)}
                  className="choice text-left aria-pressed:border-forest aria-pressed:bg-forest-soft aria-pressed:text-forest"
                >
                  <Icon className="size-5 shrink-0" />
                  {service(item)}
                </button>
              )
            })}
          </div>
        </fieldset>
      )}
      <Field
        id="amountIdr"
        hint={
          price && service('price', { low: formatIdr(price.low), high: formatIdr(price.high), drivers: price.drivers })
        }
        label={t('amountIdr')}
        error={fieldErrors.amountIdr}
        prefix="Rp"
        numeric
        value={values.amountIdr}
        onChange={(value) => change('amountIdr', value)}
      />
      <DateField
        id="expenseDate"
        label={t('expenseDate')}
        error={fieldErrors.expenseDate}
        today={today}
        value={values.expenseDate}
        onChange={(value) => change('expenseDate', value)}
      />
      {showFund && (
        <div className="card grid gap-1">
          <Field
            id="fromFundIdr"
            label={t('fromFundIdr')}
            hint={t('fromFundHint', { amount: formatIdr(availableIdr) })}
            error={fieldErrors.fromFundIdr}
            prefix="Rp"
            numeric
            value={values.fromFundIdr}
            onChange={(value) => change('fromFundIdr', value)}
          />
          {mostFromFund > 0 && parseIdr(values.fromFundIdr) !== mostFromFund && (
            <button
              type="button"
              className="min-h-11 justify-self-start font-bold text-forest underline"
              onClick={() => change('fromFundIdr', formatWholeNumber(mostFromFund))}
            >
              {t('useFund', { amount: formatIdr(mostFromFund) })}
            </button>
          )}
        </div>
      )}
      {showDetails ? (
        <div className="grid gap-5">
          {values.category === 'repair' && (
            <Field
              id="repairType"
              label={t('repairType')}
              hint={t('repairTypeHint')}
              error={fieldErrors.repairType}
              value={values.repairType}
              onChange={(value) => change('repairType', value)}
            />
          )}
          <Field
            id="shopName"
            label={t('shopName')}
            hint={t('optional')}
            error={fieldErrors.shopName}
            value={values.shopName}
            onChange={(value) => change('shopName', value)}
          />
          <Field
            id="odometerKm"
            label={t('odometerKm')}
            hint={t('optional')}
            error={fieldErrors.odometerKm}
            numeric
            value={values.odometerKm}
            onChange={(value) => change('odometerKm', value)}
          />
          <Field
            id="note"
            label={t('note')}
            hint={t('optional')}
            error={fieldErrors.note}
            value={values.note}
            onChange={(value) => change('note', value)}
          />
        </div>
      ) : (
        <button
          type="button"
          className="min-h-11 justify-self-start font-bold text-forest underline"
          onClick={() => setShowDetails(true)}
        >
          {t('addDetails')}
        </button>
      )}
      <SubmitArea sending={sending || moving} failure={failure} label={t(saved ? 'update' : 'save')} />
    </form>
  )
}
