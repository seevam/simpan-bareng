import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServiceItem } from '@/lib/service'
import { addDays, toDbDate, todayInJakarta } from '@/lib/dates'
import { testDatabaseUrl } from './url'

const session = vi.hoisted(() => ({ clerkId: null as string | null }))
vi.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: session.clerkId }), clerkClient: vi.fn() }))
process.env.DATABASE_URL = testDatabaseUrl()

const { getDb } = await import('@/lib/db')
const { getBike, getPrices, newReading } = await import('@/server/bike')
const { getBestDay, getForecast } = await import('@/server/report')
const { savePush, sendReminders } = await import('@/server/reminders')
const { takeTurn, SCREENSHOTS_PER_DAY } = await import('@/server/screenshot')
const odometer = await import('@/app/api/odometer/route')
const services = await import('@/app/api/services/[item]/route')
const push = await import('@/app/api/push/route')
const cron = await import('@/app/api/cron/reminders/route')
const screenshot = await import('@/app/api/screenshot/route')
const db = getDb()
const today = todayInJakarta()

async function addDriver(clerkId: string, extra: object = {}) {
  const { id } = await db.user.create({
    data: {
      clerkId,
      consentedAt: new Date(),
      consentVersion: 2,
      settings: {
        create: {
          bikeModel: 'Beat',
          odometerKm: 10_000,
          odometerDate: toDbDate(addDays(today, -10)),
          goalIdr: 1_000_000,
        },
      },
      ...extra,
    },
  })
  return id
}
const settingsOf = (userId: string) => db.driverSettings.findUniqueOrThrow({ where: { userId } })
const log = (userId: string, ago: number, rides: number, earningsIdr = 100_000) =>
  db.dailyLog.create({ data: { userId, logDate: toDbDate(addDays(today, -ago)), rides, earningsIdr } })
const service = (
  userId: string,
  serviceItem: ServiceItem,
  amountIdr: number,
  ago = 0,
  odometerKm: number | null = null,
) =>
  db.expense.create({
    data: {
      userId,
      serviceItem,
      amountIdr,
      odometerKm,
      category: 'routine_service',
      expenseDate: toDbDate(addDays(today, -ago)),
    },
  })
const request = (method: string, body: unknown) => new Request('http://test', { method, body: JSON.stringify(body) })
const keys = { p256dh: Buffer.alloc(65, 1).toString('base64url'), auth: Buffer.alloc(16, 1).toString('base64url') }
const endpoint = (name: string) => `https://fcm.googleapis.com/fcm/send/${name}`

let budi: string
beforeEach(async () => {
  await db.user.deleteMany()
  budi = await addDriver('budi')
  session.clerkId = 'budi'
})
afterEach(() => vi.unstubAllEnvs())
afterAll(() => db.$disconnect())

describe('the bike', () => {
  const engineOil = async () =>
    (await getBike(db, budi, await settingsOf(budi))).services.find(({ item }) => item === 'engine_oil')

  it('adds rides logged after the reading, at 5 km each', async () => {
    await log(budi, 10, 50) // on the day of the reading: already in it
    await log(budi, 5, 20)
    await log(budi, 0, 10)
    expect((await getBike(db, budi, await settingsOf(budi))).currentKm).toBe(10_150)
  })

  it('counts a service from its odometer, or from the estimate for that day', async () => {
    expect(await engineOil()).toMatchObject({ state: 'unset' })
    await log(budi, 5, 20)
    await log(budi, 1, 40)
    await service(budi, 'engine_oil', 50_000, 3)
    expect(await engineOil()).toMatchObject({ doneKm: 10_100, leftKm: 2_800 })
    await service(budi, 'engine_oil', 50_000, 0, 10_290)
    expect(await engineOil()).toMatchObject({ doneKm: 10_290, leftKm: 2_990 })
  })

  it('learns from a new reading, and ignores the same number sent again', async () => {
    await log(budi, 5, 100)
    const reading = await newReading(db, budi, 10_800)
    expect(reading).toEqual({ odometerKm: 10_800, odometerDate: toDbDate(today), kmPerRideTenths: 80 })
    expect((await odometer.PUT(request('PUT', { odometerKm: 10_800 }))).status).toBe(200)
    expect(await newReading(db, budi, 10_800)).toEqual({})
    expect((await odometer.PUT(request('PUT', { odometerKm: -1 }))).status).toBe(400)
  })

  it('lets a driver change only their own plan, and nothing beyond the odometer', async () => {
    const sari = await addDriver('sari')
    const change = (item: string, body: object) =>
      services.PUT(request('PUT', body), { params: Promise.resolve({ item }) })
    expect((await change('engine_oil', { intervalKm: 2_000, doneKm: 9_000, userId: sari })).status).toBe(200)
    expect(await db.servicePlan.findMany()).toMatchObject([{ userId: budi, intervalKm: 2_000, doneKm: 9_000 }])
    expect(await engineOil()).toMatchObject({ leftKm: 1_000 })
    expect((await change('engine_oil', { intervalKm: 2_000, doneKm: 50_000 })).status).toBe(400)
    expect((await change('wings', { intervalKm: 2_000 })).status).toBe(404)
  })
})

describe('service prices', () => {
  it('stay hidden until five real drivers recorded one, then show the middle half', async () => {
    const drivers = [budi, ...(await Promise.all(['a', 'b', 'c'].map((name) => addDriver(name))))]
    await Promise.all(drivers.map((id, index) => service(id, 'engine_oil', 40_000 + index * 10_000)))
    await service(budi, 'engine_oil', 45_000) // a second one from the same driver is not a fifth driver
    await service(await addDriver('boss', { role: 'admin' }), 'engine_oil', 1_000)
    await service(await addDriver('test', { isTest: true }), 'engine_oil', 1_000)
    await service(await addDriver('old'), 'engine_oil', 1_000, 200)
    expect((await getPrices(db)).size).toBe(0)
    await service(await addDriver('e'), 'engine_oil', 900_000)
    // Latest per driver: 45, 50, 60, 70 and 900 thousand.
    expect((await getPrices(db)).get('engine_oil')).toEqual({ drivers: 5, low: 50_000, high: 70_000 })
  })
})

describe('the report', () => {
  it('names the best weekday from several weeks', async () => {
    for (const ago of [0, 7]) await log(budi, ago, 10, 100_000)
    for (const ago of [1, 8]) await log(budi, ago, 10, 300_000)
    expect(await getBestDay(db, budi)).toBeNull()
    for (const ago of [2, 9]) await log(budi, ago, 10, 200_000)
    await log(budi, 3, 10, 900_000) // one day alone proves nothing
    expect(await getBestDay(db, budi)).toMatchObject({ averageIdr: 300_000 })
  })

  it("starts a new driver's pace at their first saving", async () => {
    const save = (ago: number) =>
      db.savingsEntry.create({
        data: { userId: budi, type: 'add', amountIdr: 50_000, entryDate: toDbDate(addDays(today, -ago)) },
      })
    await save(3)
    expect(await getForecast(db, budi, 500_000)).toBeNull()
    await save(9)
    expect(await getForecast(db, budi, 500_000)).toMatchObject({ date: addDays(today, 50) })
  })
})

describe('reminders', () => {
  const send = vi.fn(async () => true)
  beforeEach(() => void send.mockReset().mockResolvedValue(true))
  const sentTo = () =>
    (send.mock.calls as unknown[][]).map(([to, language, reminder]) => [
      (to as { endpoint: string }).endpoint,
      language,
      reminder,
    ])

  it('goes once to a driver who has not logged today', async () => {
    await savePush(db, budi, { endpoint: endpoint('budi'), ...keys })
    expect(await sendReminders(db, send)).toEqual({ sent: 1, failed: 0, removed: 0 })
    expect(sentTo()).toEqual([[endpoint('budi'), 'id', { kind: 'log' }]])
    expect(await sendReminders(db, send)).toMatchObject({ sent: 0 })
  })

  it('mentions a due service once a week, and otherwise leaves a driver who logged alone', async () => {
    await savePush(db, budi, { endpoint: endpoint('budi'), ...keys })
    await log(budi, 0, 10)
    expect(await sendReminders(db, send)).toMatchObject({ sent: 0 })
    await db.servicePlan.create({ data: { userId: budi, item: 'gear_oil', intervalKm: 8_000, doneKm: 1_000 } })
    expect(await sendReminders(db, send)).toMatchObject({ sent: 1 })
    expect(sentTo()).toEqual([[endpoint('budi'), 'id', { kind: 'service', item: 'gear_oil' }]])
    await db.pushSubscription.updateMany({ data: { lastSentOn: toDbDate(addDays(today, -1)) } })
    expect(await sendReminders(db, send)).toMatchObject({ sent: 0 })
  })

  it('leaves alone someone who stopped, or has not accepted the new consent note', async () => {
    await savePush(db, budi, { endpoint: endpoint('budi'), ...keys })
    await log(budi, 15, 10)
    expect(await sendReminders(db, send)).toMatchObject({ sent: 0 })
    await log(budi, 2, 10)
    await db.user.updateMany({ data: { consentVersion: 1 } })
    expect(await sendReminders(db, send)).toMatchObject({ sent: 0 })
  })

  it('forgets a browser that is gone, and one failure does not stop the rest', async () => {
    const sari = await addDriver('sari', { language: 'en' })
    const tono = await addDriver('tono')
    await savePush(db, budi, { endpoint: endpoint('budi'), ...keys })
    await savePush(db, sari, { endpoint: endpoint('sari'), ...keys })
    await savePush(db, tono, { endpoint: endpoint('tono'), ...keys })
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    send.mockImplementation((async (to: { endpoint: string }) => {
      if (to.endpoint.endsWith('budi')) return false
      if (to.endpoint.endsWith('sari')) throw new Error('down')
      return true
    }) as never)
    expect(await sendReminders(db, send)).toEqual({ sent: 1, failed: 1, removed: 1 })
    expect(await db.pushSubscription.count()).toBe(2)
  })

  it('moves a shared phone to whoever signed in last, and only the owner can stop it', async () => {
    const sari = await addDriver('sari')
    const body = { endpoint: endpoint('phone'), keys }
    expect((await push.POST(request('POST', body))).status).toBe(200)
    session.clerkId = 'sari'
    expect((await push.POST(request('POST', body))).status).toBe(200)
    expect(await db.pushSubscription.findMany()).toMatchObject([{ userId: sari }])
    session.clerkId = 'budi'
    await push.DELETE(request('DELETE', { endpoint: endpoint('phone') }))
    expect(await db.pushSubscription.count()).toBe(1)
    expect((await push.POST(request('POST', { endpoint: 'https://localhost/x', keys }))).status).toBe(400)
    await db.user.deleteMany({ where: { clerkId: 'sari' } })
    expect(await db.pushSubscription.count()).toBe(0)
  })

  it('runs only for a caller with the secret', async () => {
    const call = (authorization?: string) =>
      cron.GET(new Request('http://test', { headers: authorization ? { authorization } : {} }))
    vi.stubEnv('CRON_SECRET', '')
    expect((await call('Bearer ')).status).toBe(401)
    vi.stubEnv('CRON_SECRET', 'secret')
    expect((await call()).status).toBe(401)
    expect((await call('Bearer wrong')).status).toBe(401)
    expect((await call('Bearer secret')).status).toBe(200)
  })
})

describe('screenshots', () => {
  const jpeg = `/9j/${'A'.repeat(100)}`
  it('are off without a key, and refuse anything that is not a small JPEG', async () => {
    expect((await screenshot.POST(request('POST', { image: jpeg }))).status).toBe(404)
    vi.stubEnv('ANTHROPIC_API_KEY', 'x')
    vi.stubEnv('ANTHROPIC_MODEL', 'x')
    for (const image of [undefined, 'iVBORw0KGgo=', `/9j/${'A'.repeat(2_000_000)}`]) {
      expect((await screenshot.POST(request('POST', { image }))).status).toBe(400)
    }
    expect(await db.event.count()).toBe(0)
  })

  it('are limited per driver per day, even when sent together', async () => {
    const turns = await Promise.all(Array.from({ length: SCREENSHOTS_PER_DAY + 3 }, () => takeTurn(db, budi)))
    expect(turns.filter(Boolean)).toHaveLength(SCREENSHOTS_PER_DAY)
    expect(await takeTurn(db, await addDriver('sari'))).toBe(true)
  })
})

it('refuses signed-out, unconsented and unfinished drivers everywhere', async () => {
  const calls = () => [
    odometer.PUT(request('PUT', { odometerKm: 1 })),
    services.PUT(request('PUT', {}), { params: Promise.resolve({ item: 'engine_oil' }) }),
    push.POST(request('POST', {})),
    screenshot.POST(request('POST', {})),
  ]
  const statuses = async () => (await Promise.all(calls())).map(({ status }) => status)
  await db.driverSettings.deleteMany()
  expect(await statuses()).toEqual([409, 409, 409, 409])
  await db.user.updateMany({ data: { consentVersion: 1 } })
  expect(await statuses()).toEqual([403, 403, 403, 403])
  session.clerkId = null
  expect(await statuses()).toEqual([401, 401, 401, 401])
})
