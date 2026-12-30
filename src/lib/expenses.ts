import { asRecord, cleanText, isUuid, wholeNumber } from './check'
import { canRecordFor, todayInJakarta, type IsoDate } from './dates'
import { serviceItems, type ServiceItem } from './service'
import { MAX_ODOMETER_KM } from './settings'

export const expenseCategories = ['repair', 'spare_part', 'routine_service', 'fuel', 'other'] as const
export type ExpenseCategory = (typeof expenseCategories)[number]

/** Work on the bike, which is what the repair fund is for. */
const fundCategories: readonly ExpenseCategory[] = ['repair', 'spare_part', 'routine_service']
export function canUseFund(category: ExpenseCategory): boolean {
  return fundCategories.includes(category)
}

/** Far above a real bike cost, so it only catches typing mistakes. */
export const MAX_EXPENSE_IDR = 100_000_000
const MAX_SHORT_TEXT = 60
const MAX_NOTE = 300

export type ExpenseInput = {
  /** Made by the phone, so sending the same form again changes one expense instead of adding another. */
  id: string
  category: ExpenseCategory
  amountIdr: number
  expenseDate: IsoDate
  /** How much of the amount came from the repair fund. */
  fromFundIdr: number
  /** Which regular part was replaced. Restarts its reminder. */
  serviceItem: ServiceItem | null
  repairType: string | null
  shopName: string | null
  odometerKm: number | null
  note: string | null
}
export type ExpenseField = keyof ExpenseInput

export function checkExpense(
  input: unknown,
  today: IsoDate = todayInJakarta(),
): { ok: true; data: ExpenseInput } | { ok: false; fields: ExpenseField[] } {
  const raw = asRecord(input)
  const { id, category, amountIdr, expenseDate } = raw
  const fromFundIdr = raw.fromFundIdr ?? 0
  const odometerKm = raw.odometerKm ?? null
  const shopName = cleanText(raw.shopName)
  const note = cleanText(raw.note)
  // Only a repair has a repair type; drop one left over from changing the category.
  const repairType = category === 'repair' ? cleanText(raw.repairType) : ''

  // Fuel and other costs are not work on the bike.
  const serviceItem = canUseFund(category as ExpenseCategory) ? (raw.serviceItem ?? null) : null

  const fields: ExpenseField[] = []
  if (!isUuid(id)) fields.push('id')
  const knownCategory = expenseCategories.includes(category as ExpenseCategory)
  if (!knownCategory) fields.push('category')
  const goodAmount = wholeNumber(amountIdr, 1, MAX_EXPENSE_IDR)
  if (!goodAmount) fields.push('amountIdr')
  if (!canRecordFor(expenseDate, today)) fields.push('expenseDate')
  const fundLimit =
    knownCategory && !canUseFund(category as ExpenseCategory) ? 0 : goodAmount ? amountIdr : MAX_EXPENSE_IDR
  if (!wholeNumber(fromFundIdr, 0, fundLimit)) fields.push('fromFundIdr')
  if (serviceItem !== null && !serviceItems.includes(serviceItem as ServiceItem)) fields.push('serviceItem')
  if (repairType.length > MAX_SHORT_TEXT) fields.push('repairType')
  if (shopName.length > MAX_SHORT_TEXT) fields.push('shopName')
  if (odometerKm !== null && !wholeNumber(odometerKm, 0, MAX_ODOMETER_KM)) fields.push('odometerKm')
  if (note.length > MAX_NOTE) fields.push('note')
  if (fields.length > 0) return { ok: false, fields }

  return {
    ok: true,
    data: {
      id,
      category,
      amountIdr,
      expenseDate,
      fromFundIdr,
      serviceItem,
      repairType: repairType || null,
      shopName: shopName || null,
      odometerKm,
      note: note || null,
    } as ExpenseInput,
  }
}
