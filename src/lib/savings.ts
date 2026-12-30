import { asRecord, isUuid, wholeNumber } from './check'
import { canRecordFor, todayInJakarta, type IsoDate } from './dates'
import { MAX_IDR } from './money'

/** Both far above a real day, so they only catch typing mistakes. */
export const MAX_RIDES = 200
export const MAX_EARNINGS_IDR = 100_000_000

export type DailyLogInput = { rides: number; earningsIdr: number; savingIdr: number }
export type SavingsEntryInput = {
  /** Made by the phone, so sending the same form again changes one entry instead of adding another. */
  id: string
  type: 'add' | 'use'
  amountIdr: number
  entryDate: IsoDate
}
type Checked<T> = { ok: true; data: T } | { ok: false; fields: string[] }

export function checkDailyLog(input: unknown): Checked<DailyLogInput> {
  const { rides, earningsIdr, savingIdr } = asRecord(input)
  const fields: string[] = []
  if (!wholeNumber(rides, 0, MAX_RIDES)) fields.push('rides')
  if (!wholeNumber(earningsIdr, 0, MAX_EARNINGS_IDR)) fields.push('earningsIdr')
  if (!wholeNumber(savingIdr, 0, MAX_IDR)) fields.push('savingIdr')
  return fields.length > 0
    ? { ok: false, fields }
    : { ok: true, data: { rides, earningsIdr, savingIdr } as DailyLogInput }
}

export function checkSavingsEntry(input: unknown, today: IsoDate = todayInJakarta()): Checked<SavingsEntryInput> {
  const { id, type, amountIdr, entryDate } = asRecord(input)
  const fields: string[] = []
  if (!isUuid(id)) fields.push('id')
  if (type !== 'add' && type !== 'use') fields.push('type')
  if (!wholeNumber(amountIdr, 1, MAX_IDR)) fields.push('amountIdr')
  if (!canRecordFor(entryDate, today)) fields.push('entryDate')
  return fields.length > 0
    ? { ok: false, fields }
    : { ok: true, data: { id, type, amountIdr, entryDate } as SavingsEntryInput }
}

/** Whole percent from 0 to 100. Rounds down, so it only shows 100 once the goal is really reached. */
export function goalPercent(balanceIdr: number, goalIdr: number): number {
  return Math.min(100, Math.max(0, Math.floor((balanceIdr / goalIdr) * 100)))
}

/** Bike costs as a whole percent of earnings, or null without earnings. Any cost shows as at least 1%. */
export function costSharePercent(bikeCostsIdr: number, earningsIdr: number): number | null {
  if (earningsIdr === 0) return null
  const percent = Math.round((bikeCostsIdr / earningsIdr) * 100)
  return bikeCostsIdr > 0 ? Math.max(1, percent) : 0
}
