import { describe, expect, it } from 'vitest'
import { forecastGoal } from '@/lib/goal'
import { formatShortIdr } from '@/lib/money'
import { checkPush, isPushEndpoint } from '@/lib/push'
import { byUrgency, checkServicePlan, itemsFor, learnKmPerRideTenths, serviceStatus } from '@/lib/service'

describe('serviceStatus', () => {
  it.each([
    [10_000, 3_000, 'ok'],
    [12_699, 301, 'ok'],
    [12_700, 300, 'soon'],
    [13_000, 0, 'due'],
    [13_400, -400, 'due'],
  ])('at %i km has %i km left', (currentKm, leftKm, state) => {
    expect(serviceStatus('engine_oil', 3_000, 10_000, currentKm)).toMatchObject({ leftKm, state })
  })

  it('knows nothing until the driver says when, and never promises more than one interval', () => {
    expect(serviceStatus('v_belt', 20_000, null, 5_000)).toMatchObject({ leftKm: null, state: 'unset' })
    expect(serviceStatus('v_belt', 20_000, 9_000, 5_000).leftKm).toBe(20_000)
  })

  it('sorts by urgency, unset last', () => {
    const list = [
      serviceStatus('v_belt', 20_000, null, 5_000),
      serviceStatus('air_filter', 16_000, 4_000, 5_000),
      serviceStatus('engine_oil', 3_000, 2_500, 5_000),
      serviceStatus('gear_oil', 8_000, -4_000, 5_000),
    ]
    expect(list.sort(byUrgency).map(({ item }) => item)).toEqual(['gear_oil', 'engine_oil', 'air_filter', 'v_belt'])
  })

  it('leaves engine parts out for an electric bike', () => {
    expect(itemsFor('electric')).toEqual(['brake_pads'])
  })
})

describe('checkServicePlan', () => {
  it('allows a little beyond the estimate, not more', () => {
    expect(checkServicePlan({ intervalKm: 3_000, doneKm: 10_900 }, 10_000).ok).toBe(true)
    expect(checkServicePlan({ intervalKm: 3_000 }, 10_000)).toEqual({
      ok: true,
      data: { intervalKm: 3_000, doneKm: null },
    })
    expect(checkServicePlan({ intervalKm: 0, doneKm: 11_001 }, 10_000)).toEqual({
      ok: false,
      fields: ['intervalKm', 'doneKm'],
    })
  })
})

it('learns the distance per ride only from enough rides, within reason', () => {
  expect(learnKmPerRideTenths(50, 600, 100)).toBe(60)
  expect(learnKmPerRideTenths(50, 600, 19)).toBe(50)
  expect(learnKmPerRideTenths(50, -600, 100)).toBe(50)
  expect(learnKmPerRideTenths(50, 100_000, 20)).toBe(250)
})

describe('forecastGoal', () => {
  const today = '2026-12-28'
  it('uses the pace so far, and shows what a little more would do', () => {
    // 10.000 a day; 5 rides a day more at 2.000 doubles it.
    expect(forecastGoal(300_000, { addedIdr: 100_000, rides: 50, days: 10 }, today)).toEqual({
      date: '2027-01-27',
      withExtra: { date: '2027-01-12', daysSooner: 15 },
    })
  })
  it('stays silent with too little to go on, or nothing left to save', () => {
    expect(forecastGoal(300_000, { addedIdr: 100_000, rides: 50, days: 6 }, today)).toBeNull()
    expect(forecastGoal(300_000, { addedIdr: 0, rides: 50, days: 10 }, today)).toBeNull()
    expect(forecastGoal(0, { addedIdr: 100_000, rides: 50, days: 10 }, today)).toBeNull()
  })
  it('gives no date more than a year away', () => {
    expect(forecastGoal(10_000_000, { addedIdr: 100_000, rides: 0, days: 10 }, today)).toEqual({
      date: null,
      withExtra: null,
    })
    expect(forecastGoal(5_000_000, { addedIdr: 100_000, rides: 100, days: 10 }, today)).toMatchObject({
      date: null,
      withExtra: { daysSooner: null },
    })
  })
})

it('shortens amounts for chart labels', () => {
  expect(['id', 'en'].map((locale) => formatShortIdr(142_300, locale as 'id'))).toEqual(['142rb', '142k'])
  expect(['id', 'en'].map((locale) => formatShortIdr(1_250_000, locale as 'id'))).toEqual(['1,3jt', '1.3m'])
  expect(formatShortIdr(999_600, 'id')).toBe('1jt')
})

describe('push addresses', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/abc',
    'https://wns2-sg2p.notify.windows.com/w/?token=abc',
  ])('accepts %s', (address) => expect(isPushEndpoint(address)).toBe(true))

  it.each([
    'http://fcm.googleapis.com/abc',
    'https://fcm.googleapis.com.evil.example/abc',
    'https://evilpush.apple.com/abc',
    'https://fcm.googleapis.com:8443/abc',
    'https://user@fcm.googleapis.com/abc',
    'https://localhost/abc',
    'https://169.254.169.254/latest',
    'not a url',
    null,
  ])('refuses %s', (address) => expect(isPushEndpoint(address)).toBe(false))

  it('needs keys of the right size', () => {
    const endpoint = 'https://fcm.googleapis.com/fcm/send/abc'
    const keys = { p256dh: Buffer.alloc(65, 1).toString('base64url'), auth: Buffer.alloc(16, 1).toString('base64url') }
    expect(checkPush({ endpoint, keys, expirationTime: null })).toEqual({ endpoint, ...keys })
    expect(checkPush({ endpoint, keys: { ...keys, auth: 'abc' } })).toBeNull()
    expect(checkPush({ endpoint })).toBeNull()
  })
})
