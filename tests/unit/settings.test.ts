import { describe, expect, it } from 'vitest'
import { checkSettings } from '@/lib/settings'

const good = { bikeModel: 'Honda Beat', bikeType: 'petrol', odometerKm: 0, goalIdr: 1_000_000, perRideIdr: 3_000 }

describe('checkSettings', () => {
  it('accepts good input, trims it and drops unknown fields', () => {
    expect(checkSettings({ ...good, bikeModel: ' Honda Beat ', userId: 'someone-else' })).toEqual({
      ok: true,
      data: good,
    })
  })

  it.each([
    ['bikeModel', '   '],
    ['bikeModel', 'x'.repeat(61)],
    ['bikeType', 'diesel'],
    ['odometerKm', -1],
    ['odometerKm', 1.5],
    ['odometerKm', null],
    ['goalIdr', 0],
    ['goalIdr', '1000000'],
    ['goalIdr', 3_000_000_000],
    ['perRideIdr', 0],
    ['perRideIdr', 1_000_001],
  ])('rejects %s = %s', (field, value) => {
    expect(checkSettings({ ...good, [field]: value })).toEqual({ ok: false, fields: [field] })
  })

  it.each([null, undefined, 'text', []])('rejects %s', (input) => expect(checkSettings(input).ok).toBe(false))
})
