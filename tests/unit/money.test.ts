import { describe, expect, it } from 'vitest'
import { DEFAULT_PER_RIDE_IDR, formatIdr, MAX_IDR, parseIdr, parseWholeNumber, suggestedSaving } from '@/lib/money'

describe('money', () => {
  it('formats rupiah with dots', () => {
    expect(formatIdr(0)).toBe('Rp\u00a00')
    expect(formatIdr(36_000)).toBe('Rp\u00a036.000')
    expect(formatIdr(-1_250_000)).toBe('-Rp\u00a01.250.000')
  })

  it.each([
    ['36000', 36_000],
    ['36.000', 36_000],
    ['1,250,000', 1_250_000],
    [' Rp 36.000 ', 36_000],
    ['0', 0],
    [String(MAX_IDR), MAX_IDR],
  ])('reads %s', (input, amount) => expect(parseIdr(input)).toBe(amount))

  it.each(['', 'abc', '-5000', '36.5', '3.60.00', '12e3', String(MAX_IDR + 1)])('rejects "%s"', (input) =>
    expect(parseIdr(input)).toBeNull(),
  )

  it('reads an odometer but not a price as a whole number', () => {
    expect(parseWholeNumber('28.450')).toBe(28_450)
    expect(parseWholeNumber('Rp 28.450')).toBeNull()
  })

  it('suggests rides times the amount per ride', () => {
    expect(suggestedSaving(12, DEFAULT_PER_RIDE_IDR)).toBe(36_000)
  })
})
