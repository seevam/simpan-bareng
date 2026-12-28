import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { toDbDate } from '@/lib/dates'
import { newId } from '@/lib/new-id'
import { testDatabaseUrl } from './url'

const session = vi.hoisted(() => ({ clerkId: null as string | null }))
vi.mock('@clerk/nextjs/server', () => ({ auth: async () => ({ userId: session.clerkId }), clerkClient: vi.fn() }))
process.env.DATABASE_URL = testDatabaseUrl()

const { getDb } = await import('@/lib/db')
const { getMetrics } = await import('@/server/usage')
const feedback = await import('@/app/api/feedback/route')
const opened = await import('@/app/api/opened/route')
const admin = await import('@/app/api/admin/metrics/route')
const db = getDb()

// A Wednesday; its week starts on Monday 2026-12-21.
const today = '2026-12-23'

async function addUser(clerkId: string, joined = '2026-12-21', extra: object = {}, setUp = true) {
  const user = await db.user.create({
    data: {
      clerkId,
      consentedAt: new Date(),
      consentVersion: 2,
      createdAt: new Date(`${joined}T09:00:00+07:00`),
      ...extra,
      ...(setUp && {
        settings: {
          create: { bikeModel: 'Beat', odometerKm: 0, odometerDate: new Date('2026-01-01'), goalIdr: 100_000 },
        },
      }),
    },
  })
  return user.id
}
const log = (userId: string, day: string) =>
  db.dailyLog.create({ data: { userId, logDate: toDbDate(day), rides: 1, earningsIdr: 1 } })
const spend = (userId: string, day: string, category: 'repair' | 'fuel' = 'fuel', fromFundIdr = 0) =>
  db.expense.create({
    data: {
      userId,
      expenseDate: toDbDate(day),
      category,
      amountIdr: 50_000,
      ...(fromFundIdr > 0 && {
        savingsEntry: { create: { userId, entryDate: toDbDate(day), type: 'use', amountIdr: fromFundIdr } },
      }),
    },
  })
const save = (userId: string, amountIdr: number) =>
  db.savingsEntry.create({ data: { userId, entryDate: toDbDate(today), type: 'add', amountIdr } })
const send = (body: object) =>
  feedback.POST(new Request('http://test/', { method: 'POST', body: JSON.stringify(body) }))

beforeEach(async () => {
  await db.user.deleteMany()
  session.clerkId = null
})
afterAll(() => db.$disconnect())

describe('usage numbers', () => {
  it('start at zero', async () => {
    const metrics = await getMetrics(db, today)
    expect(metrics).toMatchObject({ registered: 0, savedIdr: 0, repairs: 0, repairsCovered: 0, week2: { eligible: 0 } })
    expect(metrics.weeks).toHaveLength(8)
    expect(metrics.weeks[0]).toEqual({
      start: '2026-12-21',
      end: '2026-12-27',
      activeDrivers: 0,
      averageDaysLogged: null,
    })
    expect(metrics.weeks[7]!.start).toBe('2026-11-02')
  })

  it('leave out admins, test accounts and unfinished sign-ups', async () => {
    const people = [
      await addUser('driver', '2026-12-01'),
      await addUser('admin', '2026-12-01', { role: 'admin' }),
      await addUser('tester', '2026-12-01', { isTest: true }),
      await addUser('unfinished', '2026-12-01', {}, false),
    ]
    for (const id of people) {
      await log(id, today)
      await log(id, '2026-12-10')
      await save(id, 60_000)
      await spend(id, today, 'repair', 10_000)
    }
    const metrics = await getMetrics(db, today)
    expect(metrics).toMatchObject({
      registered: 1,
      savedIdr: 60_000,
      repairs: 1,
      repairsCovered: 1,
      week2: { eligible: 1, returned: 1 },
    })
    expect(metrics.weeks[0]).toMatchObject({ activeDrivers: 1, averageDaysLogged: 1 })
  })

  it('count active drivers and average days logged per week', async () => {
    const [a, b, c] = [
      await addUser('a', '2026-12-14'),
      await addUser('b', '2026-12-14'),
      await addUser('c', '2026-12-14'),
    ]
    // Last week: a logs 3 days and spends once, b only spends twice. (3 + 0) / 2 = 1.5
    await log(a, '2026-12-14')
    await log(a, '2026-12-16')
    await log(a, '2026-12-20')
    await spend(a, '2026-12-16')
    await spend(b, '2026-12-15')
    await spend(b, '2026-12-15')
    // This week: only c, once.
    await log(c, '2026-12-21')
    const { weeks } = await getMetrics(db, today)
    expect(weeks.slice(0, 3).map((week) => [week.activeDrivers, week.averageDaysLogged])).toEqual([
      [1, 1],
      [2, 1.5],
      [0, null],
    ])
  })

  it('ignore days before a driver signed up, in Jakarta time', async () => {
    // 18:00 UTC on the 20th is already the 21st in Jakarta.
    const id = await addUser('a', '2026-12-21', { createdAt: new Date('2026-12-20T18:00:00Z') })
    await log(id, '2026-12-20')
    await log(id, '2026-12-21')
    const { weeks } = await getMetrics(db, today)
    expect(weeks.slice(0, 2).map((week) => week.activeDrivers)).toEqual([1, 0])
  })

  it('count a return on days 7 to 13 only, once those days are over', async () => {
    const joined = '2026-12-01'
    const days = { day6: '2026-12-07', day7: '2026-12-08', day13: '2026-12-14', day14: '2026-12-15' }
    for (const [name, day] of Object.entries(days)) await log(await addUser(name, joined), day)
    await spend(await addUser('spender', joined), '2026-12-10')
    // Joined 13 days ago: still has today to come back.
    await log(await addUser('recent', '2026-12-10'), '2026-12-18')
    // Joined 14 days ago: just counted, and did not return.
    await addUser('just', '2026-12-09')
    expect((await getMetrics(db, today)).week2).toEqual({ eligible: 6, returned: 3 })
  })

  it('count only repairs, and only those the fund helped pay for', async () => {
    const id = await addUser('a')
    await spend(id, today, 'repair')
    await spend(id, today, 'repair', 1_000)
    await spend(id, today, 'fuel')
    expect(await getMetrics(db, today)).toMatchObject({ repairs: 2, repairsCovered: 1, savedIdr: 0 })
  })

  it('handle a total larger than one amount can hold', async () => {
    const id = await addUser('a')
    await save(id, 2_000_000_000)
    await save(id, 2_000_000_000)
    expect((await getMetrics(db, today)).savedIdr).toBe(4_000_000_000)
  })

  it('open only to admins', async () => {
    await addUser('driver')
    await addUser('boss', today, { role: 'admin' }, false)
    expect((await admin.GET()).status).toBe(401)
    session.clerkId = 'driver'
    expect((await admin.GET()).status).toBe(403)
    session.clerkId = 'boss'
    expect(await (await admin.GET()).json()).toMatchObject({ registered: 1 })
  })
})

describe('feedback', () => {
  it('is stored once, however often the same form is sent', async () => {
    await addUser('budi')
    session.clerkId = 'budi'
    const id = newId()
    const answers = await Promise.all(Array.from({ length: 5 }, () => send({ id, rating: 4, message: ' Bagus ' })))
    expect(answers.map(({ status }) => status)).toEqual(Array(5).fill(200))
    expect(await db.feedback.findMany()).toMatchObject([{ rating: 4, message: 'Bagus' }])
    expect(await db.event.count({ where: { name: 'feedback_sent' } })).toBe(1)
  })

  it('checks the input and who is sending', async () => {
    expect((await send({ id: newId(), rating: 5 })).status).toBe(401)
    await addUser('budi')
    await addUser('sari')
    session.clerkId = 'budi'
    for (const rating of [0, 6, 2.5, null]) expect((await send({ id: newId(), rating })).status).toBe(400)
    expect((await send({ id: newId(), rating: 5, message: 'x'.repeat(1_001) })).status).toBe(400)
    const id = newId()
    expect((await send({ id, rating: 5 })).status).toBe(200)
    session.clerkId = 'sari'
    expect((await send({ id, rating: 1 })).status).toBe(404)
    expect(await db.feedback.findMany()).toMatchObject([{ rating: 5 }])
  })
})

describe('app_opened', () => {
  it('counts once a day per driver', async () => {
    const id = await addUser('budi')
    session.clerkId = 'budi'
    await opened.POST()
    await opened.POST()
    expect(await db.event.count({ where: { name: 'app_opened' } })).toBe(1)
    await db.event.updateMany({
      where: { userId: id },
      data: { createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    })
    await opened.POST()
    expect(await db.event.count({ where: { name: 'app_opened' } })).toBe(2)
  })
})
