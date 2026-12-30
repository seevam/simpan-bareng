import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, todayInJakarta } from '@/lib/dates'
import { newId } from '@/lib/new-id'
import { testDatabaseUrl } from './url'

const session = vi.hoisted(() => ({ clerkId: null as string | null }))
vi.mock('@clerk/nextjs/server', () => ({
  auth: async () => ({ userId: session.clerkId }),
  clerkClient: async () => {
    throw new Error('Not expected: every test user already has a row')
  },
}))
process.env.DATABASE_URL = testDatabaseUrl()

const { getDb } = await import('@/lib/db')
const logs = await import('@/app/api/logs/[date]/route')
const savings = await import('@/app/api/savings/route')
const oneEntry = await import('@/app/api/savings/[id]/route')
const db = getDb()
const today = todayInJakarta()

const request = (method: string, body?: unknown) =>
  new Request('http://test/', { method, body: body === undefined ? undefined : JSON.stringify(body) })
const saveLog = (savingIdr: number, date = today, rides = 12) =>
  logs.PUT(request('PUT', { rides, earningsIdr: 180_000, savingIdr }), { params: Promise.resolve({ date }) })
const record = (type: 'add' | 'use', amountIdr: number, id = newId()) =>
  savings.POST(request('POST', { id, type, amountIdr, entryDate: today }))
const remove = (id: string) => oneEntry.DELETE(request('DELETE'), { params: Promise.resolve({ id }) })
const list = async () => (await savings.GET()).json()
const balance = async () => (await list()).balanceIdr
const countEvents = (name: string) => db.event.count({ where: { name } })

async function addDriver(clerkId: string, consentedAt: Date | null = new Date()) {
  return db.user.create({
    data: {
      clerkId,
      consentedAt,
      consentVersion: 2,
      settings: {
        create: { bikeModel: 'Honda Beat', odometerKm: 0, odometerDate: new Date('2026-01-01'), goalIdr: 100_000 },
      },
    },
  })
}

beforeEach(async () => {
  await db.user.deleteMany()
  await addDriver('budi')
  await addDriver('sari')
  session.clerkId = 'budi'
})
afterAll(() => db.$disconnect())

describe('daily log', () => {
  it('never double-counts when repeated or edited', async () => {
    expect(await (await saveLog(36_000)).json()).toEqual({
      balanceIdr: 36_000,
      goalReached: false,
      gears: { added: 5, total: 5 },
    })
    await saveLog(36_000)
    expect(await balance()).toBe(36_000)
    await saveLog(45_000, today, 15)
    expect(await balance()).toBe(45_000)
    expect(await db.dailyLog.findMany()).toMatchObject([{ rides: 15 }])
    expect(await db.savingsEntry.count()).toBe(1)
    expect(await countEvents('savings_added')).toBe(1)
  })

  it('never double-counts when saves overlap', async () => {
    const answers = await Promise.all(Array.from({ length: 8 }, () => saveLog(36_000)))
    expect(answers.map(({ status }) => status)).toEqual(Array(8).fill(200))
    expect(await db.dailyLog.count()).toBe(1)
    expect(await balance()).toBe(36_000)
  })

  it('drops the linked saving when set to 0 and can bring it back', async () => {
    await saveLog(36_000)
    await saveLog(0)
    expect(await db.savingsEntry.count()).toBe(0)
    expect(await db.dailyLog.count()).toBe(1)
    await saveLog(10_000)
    expect(await balance()).toBe(10_000)
  })

  it('dates the saving on the day of the log', async () => {
    const day = addDays(today, -3)
    await saveLog(36_000, day)
    expect((await list()).entries).toMatchObject([{ entryDate: day, type: 'add' }])
  })

  it('accepts the past 7 days only', async () => {
    const status = async (days: number) => (await saveLog(1_000, addDays(today, days))).status
    expect([await status(-7), await status(-8), await status(1)]).toEqual([200, 400, 400])
    expect((await saveLog(1_000, 'nonsense')).status).toBe(400)
  })

  it('rejects an edit that would take back money already used, and changes nothing', async () => {
    await saveLog(36_000)
    await record('use', 30_000)
    const answer = await saveLog(20_000, today, 5)
    expect(answer.status).toBe(409)
    expect(await answer.json()).toEqual({ error: 'insufficient_balance', shortfallIdr: 10_000 })
    expect(await balance()).toBe(6_000)
    expect(await db.dailyLog.findFirst()).toMatchObject({ rides: 12 })
  })
})

describe('money added or used by hand', () => {
  it('adds, uses and lists with the balance', async () => {
    await record('add', 50_000)
    await record('use', 20_000)
    const { balanceIdr, entries } = await list()
    expect(balanceIdr).toBe(30_000)
    expect(entries).toHaveLength(2)
  })

  it('rejects using more than the balance', async () => {
    await record('add', 50_000)
    expect(await (await record('use', 50_001)).json()).toMatchObject({ shortfallIdr: 1 })
    expect((await record('use', 50_000)).status).toBe(200)
    expect(await balance()).toBe(0)
    expect(await countEvents('savings_used')).toBe(1)
  })

  it('cannot be overdrawn by simultaneous requests', async () => {
    await record('add', 50_000)
    const answers = await Promise.all(Array.from({ length: 6 }, () => record('use', 20_000)))
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(2)
    expect(answers.filter(({ status }) => status === 409)).toHaveLength(4)
    expect(await balance()).toBe(10_000)
  })

  it('changes the same entry when the form is sent again', async () => {
    const id = newId()
    await Promise.all([record('add', 50_000, id), record('add', 50_000, id), record('add', 50_000, id)])
    await record('add', 60_000, id)
    expect(await balance()).toBe(60_000)
    expect(await countEvents('savings_added')).toBe(1)
  })

  it('deletes, unless the money is already used', async () => {
    const id = newId()
    await record('add', 50_000, id)
    const useId = newId()
    await record('use', 10_000, useId)
    expect((await remove(id)).status).toBe(409)
    expect((await remove(useId)).status).toBe(200)
    expect((await remove(id)).status).toBe(200)
    expect((await remove(id)).status).toBe(404)
    expect(await balance()).toBe(0)
  })

  it('cannot change or delete an entry that belongs to a log', async () => {
    await saveLog(36_000)
    const [{ id }] = (await list()).entries
    expect((await remove(id)).status).toBe(404)
    expect((await record('add', 1, id)).status).toBe(404)
    expect(await balance()).toBe(36_000)
  })
})

describe('goal', () => {
  it('is announced when crossed, not on every save after', async () => {
    await record('add', 90_000)
    expect(await (await saveLog(10_000)).json()).toMatchObject({ balanceIdr: 100_000, goalReached: true })
    expect(await (await saveLog(20_000)).json()).toMatchObject({ goalReached: false })
    expect(await countEvents('goal_reached')).toBe(1)
  })
})

describe('access', () => {
  it("keeps one driver out of another's savings", async () => {
    const id = newId()
    await record('add', 50_000, id)
    await saveLog(36_000)
    session.clerkId = 'sari'
    expect(await list()).toEqual({ balanceIdr: 0, entries: [] })
    expect((await remove(id)).status).toBe(404)
    expect((await record('add', 1, id)).status).toBe(404)
    expect((await record('use', 1)).status).toBe(409)
    await saveLog(5_000)
    session.clerkId = 'budi'
    expect(await balance()).toBe(86_000)
  })

  it('needs a session and consent', async () => {
    await addDriver('new', null)
    session.clerkId = 'new'
    expect([(await saveLog(1)).status, (await record('add', 1)).status]).toEqual([403, 403])
    session.clerkId = null
    expect([(await saveLog(1)).status, (await record('add', 1)).status, (await savings.GET()).status]).toEqual([
      401, 401, 401,
    ])
  })
})
