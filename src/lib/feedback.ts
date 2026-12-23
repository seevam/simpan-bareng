import { asRecord, cleanText, isUuid, wholeNumber } from './check'

export const ratings = [1, 2, 3, 4, 5] as const
export const MAX_FEEDBACK = 1_000

export type FeedbackInput = {
  /** Made by the phone, so sending the same form again changes one message instead of adding another. */
  id: string
  rating: number
  message: string | null
}

export function checkFeedback(input: unknown): { ok: true; data: FeedbackInput } | { ok: false; fields: string[] } {
  const raw = asRecord(input)
  const { id, rating } = raw
  const message = cleanText(raw.message)
  const fields: string[] = []
  if (!isUuid(id)) fields.push('id')
  if (!wholeNumber(rating, 1, 5)) fields.push('rating')
  if (message.length > MAX_FEEDBACK) fields.push('message')
  return fields.length > 0
    ? { ok: false, fields }
    : { ok: true, data: { id, rating, message: message || null } as FeedbackInput }
}
