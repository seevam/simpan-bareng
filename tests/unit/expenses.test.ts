import { describe, expect, it } from 'vitest'
import { addMonths, isMonth } from '@/lib/dates'
import { checkExpense } from '@/lib/expenses'

const today = '2026-12-22'
const good = {
  id: '0b0e8a52-5c1c-4d55-9d53-0d6b8a3e1f11',
  category: 'repair',
  serviceItem: 'brake_pads',
  amountIdr: 50_000,
  expenseDate: today,
  fromFundIdr: 20_000,
  repairType: ' Rem depan ',
  shopName: '',
  odometerKm: null,
  note: 'a\0b',
}

describe('checkExpense', () => {
  it('cleans text and turns empty details into null', () => {
    expect(checkExpense(good, today)).toEqual({
      ok: true,
      data: { ...good, repairType: 'Rem depan', shopName: null, note: 'ab' },
    })
  })

  it('needs only the id, category, amount and date', () => {
    const { id, amountIdr, expenseDate } = good
    expect(checkExpense({ id, category: 'fuel', amountIdr, expenseDate }, today)).toMatchObject({
      ok: true,
      data: { fromFundIdr: 0, repairType: null, odometerKm: null },
    })
  })

  it('drops a service item from fuel, and refuses an unknown one', () => {
    expect(checkExpense({ ...good, category: 'fuel', fromFundIdr: 0 }, today)).toMatchObject({
      data: { serviceItem: null },
    })
    expect(checkExpense({ ...good, serviceItem: 'wings' }, today)).toEqual({ ok: false, fields: ['serviceItem'] })
  })

  it.each([
    ['id', 'x'],
    ['category', 'insurance'],
    ['amountIdr', 0],
    ['amountIdr', 100_000_001],
    ['expenseDate', '2026-12-23'],
    ['expenseDate', 20261222],
    ['fromFundIdr', 50_001],
    ['fromFundIdr', -1],
    ['fromFundIdr', NaN],
    ['repairType', 'x'.repeat(61)],
    ['odometerKm', NaN],
    ['note', 'x'.repeat(301)],
  ])('rejects %s = %s', (field, value) => {
    expect(checkExpense({ ...good, [field]: value }, today)).toEqual({ ok: false, fields: [field] })
  })

  it('keeps fuel and other costs out of the repair fund', () => {
    expect(checkExpense({ ...good, category: 'fuel' }, today)).toEqual({ ok: false, fields: ['fromFundIdr'] })
    expect(checkExpense({ ...good, category: 'spare_part' }, today)).toMatchObject({
      ok: true,
      data: { repairType: null },
    })
  })
})

describe('months', () => {
  it('moves across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
  })

  it('rejects months that do not exist', () => {
    expect(['2026-12', '2026-13', '2026-1', 'x'].map(isMonth)).toEqual([true, false, false, false])
  })
})
