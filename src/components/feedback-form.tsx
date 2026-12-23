'use client'

import { useTranslations } from 'next-intl'
import { useState, type FormEvent } from 'react'
import { checkFeedback, ratings } from '@/lib/feedback'
import { newId } from '@/lib/new-id'
import { generalFailure, useSend, type GeneralFailure } from '@/lib/use-send'
import { SubmitArea } from './submit-area'

export function FeedbackForm() {
  const t = useTranslations('Feedback')
  const errors = useTranslations('Errors')
  const { sending, send } = useSend()
  // Kept until a send succeeds, so trying again after a lost answer does not send it twice.
  const [id, setId] = useState(newId)
  const [rating, setRating] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [badFields, setBadFields] = useState<string[]>([])
  const [failure, setFailure] = useState<GeneralFailure | 'check' | null>(null)
  const [sent, setSent] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (sending) return
    setFailure(null)
    setSent(false)
    const checked = checkFeedback({ id, rating, message })
    const result = checked.ok ? await send('POST', '/api/feedback', checked.data) : null
    if (result?.ok) {
      setSent(true)
      setId(newId())
      setRating(null)
      setMessage('')
    } else if (!checked.ok) {
      setBadFields(checked.fields)
      setFailure('check')
    } else if (result) {
      setFailure(generalFailure(result))
    }
  }

  function edited() {
    setBadFields([])
    setSent(false)
  }

  return (
    <form onSubmit={submit} noValidate className="card grid gap-4">
      <div>
        <h2 className="text-lg font-extrabold text-forest">{t('title')}</h2>
        <p className="text-sm text-muted">{t('intro')}</p>
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-sm font-semibold">{t('rating')}</legend>
        <div className="grid grid-cols-5 gap-2">
          {ratings.map((value) => (
            <label
              key={value}
              className="flex min-h-12 items-center justify-center rounded-xl border border-line bg-white font-bold has-checked:border-forest has-checked:bg-forest has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
            >
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                onChange={() => {
                  setRating(value)
                  edited()
                }}
                className="sr-only"
              />
              {value}
            </label>
          ))}
        </div>
        <p className={`text-sm ${badFields.includes('rating') ? 'text-danger' : 'text-muted'}`}>
          {badFields.includes('rating') ? errors('rating') : t('scale')}
        </p>
      </fieldset>
      <div className="grid gap-1.5">
        <label htmlFor="message" className="text-sm font-semibold">
          {t('message')}
        </label>
        <textarea
          id="message"
          rows={4}
          className="field py-3"
          value={message}
          onChange={(event) => {
            setMessage(event.target.value)
            edited()
          }}
          aria-invalid={badFields.includes('message')}
        />
        {badFields.includes('message') && <p className="text-sm text-danger">{errors('message')}</p>}
      </div>
      <SubmitArea sending={sending} failure={failure} message={sent ? t('thanks') : undefined} label={t('send')} />
    </form>
  )
}
