import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, addMonths, monthOf, todayInJakarta } from '@/lib/dates'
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
const expenses = await import('@/app/api/expenses/route')
const oneExpense = await import('@/app/api/expenses/[id]/route')
const savings = await import('@/app/api/savings/route')
const oneEntry = await import('@/app/api/savings/[id]/route')
const db = getDb()
const today = todayInJakarta()

const request = (method: string, body?: unknown, query = '') =>
  new Request(`http://test/${query}`, { method, body: body === undefined ? undefined : JSON.stringify(body) })
const at = (id: string) => ({ params: Promise.resolve({ id }) })
const repair = { category: 'repair', amountIdr: 80_000, expenseDate: today, fromFundIdr: 0 }
const add = (values: object = {}, id = newId()) => expenses.POST(request('POST', { ...repair, id, ...values }))
const edit = (id: string, values: object) => oneExpense.PATCH(request('PATCH', { ...repair, ...values }), at(id))
const remove = (id: string) => oneExpense.DELETE(request('DELETE'), at(id))
const list = async (month = '') => (await expenses.GET(request('GET', undefined, month && `?month=${month}`))).json()
const fund = async () => (await savings.GET()).json()
const balance = async () => (await fund()).balanceIdr
const countEvents = (name: string) => db.event.count({ where: { name } })

beforeEach(async () => {
  await db.user.deleteMany()
  for (const clerkId of ['budi', 'sari']) {
    await db.user.create({
      data: {
        clerkId,
        consentedAt: new Date(),
        consentVersion: 2,
        settings: {
          create: { bikeModel: 'Honda Beat', odometerKm: 0, odometerDate: new Date('2026-01-01'), goalIdr: 1_000_000 },
        },
      },
    })
  }
  session.clerkId = 'budi'
  await savings.POST(request('POST', { id: newId(), type: 'add', amountIdr: 100_000, entryDate: today }))
})
afterAll(() => db.$disconnect())

describe('recording an expense', () => {
  it('leaves the fund alone unless told otherwise', async () => {
    expect((await add({ category: 'fuel' })).status).toBe(200)
    expect(await balance()).toBe(100_000)
    expect(await list()).toMatchObject({ totalIdr: 80_000, expenses: [{ category: 'fuel', fromFundIdr: 0 }] })
  })

  it('takes part of a repair from the fund as one linked entry', async () => {
    await add({ fromFundIdr: 30_000 })
    expect(await balance()).toBe(70_000)
    expect(await list()).toMatchObject({ totalIdr: 80_000, expenses: [{ fromFundIdr: 30_000 }] })
    expect(await countEvents('savings_used')).toBe(1)
  })

  it('counts once when the same form is sent several times', async () => {
    const id = newId()
    const answers = await Promise.all(Array.from({ length: 6 }, () => add({ fromFundIdr: 80_000 }, id)))
    expect(answers.map(({ status }) => status)).toEqual(Array(6).fill(200))
    expect((await list()).totalIdr).toBe(80_000)
    expect(await balance()).toBe(20_000)
    expect(await countEvents('expense_added')).toBe(1)
  })

  it('saves nothing if the fund does not cover it', async () => {
    const answer = await add({ amountIdr: 200_000, fromFundIdr: 120_000 })
    expect(answer.status).toBe(409)
    expect(await answer.json()).toMatchObject({ shortfallIdr: 20_000 })
    expect(await db.expense.count()).toBe(0)
    expect(await balance()).toBe(100_000)
  })

  it('cannot overdraw the fund with simultaneous expenses', async () => {
    const answers = await Promise.all(Array.from({ length: 4 }, () => add({ fromFundIdr: 60_000 })))
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(1)
    expect(await balance()).toBe(40_000)
    expect(await db.expense.count()).toBe(1)
  })
})

describe('changing an expense', () => {
  it('updates, removes and brings back the linked entry', async () => {
    const id = newId()
    await add({ fromFundIdr: 30_000 }, id)
    const yesterday = addDays(today, -1)
    await edit(id, { fromFundIdr: 80_000, expenseDate: yesterday })
    expect(await balance()).toBe(20_000)
    expect(await db.savingsEntry.findUnique({ where: { expenseId: id } })).toMatchObject({
      entryDate: new Date(`${yesterday}T00:00:00Z`),
    })
    await edit(id, { category: 'fuel' })
    expect(await balance()).toBe(100_000)
    await edit(id, { fromFundIdr: 10_000 })
    expect(await balance()).toBe(90_000)
    expect(await db.expense.count()).toBe(1)
  })

  it('changes nothing if the fund does not cover the edit', async () => {
    const id = newId()
    await add({ fromFundIdr: 30_000 }, id)
    expect((await edit(id, { amountIdr: 500_000, fromFundIdr: 100_001 })).status).toBe(409)
    expect(await list()).toMatchObject({ expenses: [{ amountIdr: 80_000, fromFundIdr: 30_000 }] })
  })

  it('deletes the linked entry with it', async () => {
    const id = newId()
    await add({ fromFundIdr: 30_000 }, id)
    expect((await remove(id)).status).toBe(200)
    expect(await balance()).toBe(100_000)
    expect((await fund()).entries).toHaveLength(1)
    expect((await remove(id)).status).toBe(404)
    expect((await edit(id, {})).status).toBe(404)
    expect(await db.expense.count()).toBe(0)
  })

  it('does not let the savings screen change the linked entry', async () => {
    await add({ fromFundIdr: 30_000 })
    const entry = await db.savingsEntry.findFirstOrThrow({ where: { type: 'use' } })
    expect((await oneEntry.DELETE(request('DELETE'), at(entry.id))).status).toBe(404)
    expect(await balance()).toBe(70_000)
  })
})

describe('listing', () => {
  it('shows one month at a time', async () => {
    const lastMonth = addMonths(monthOf(today), -1)
    await add({ amountIdr: 1_000, expenseDate: `${lastMonth}-01` })
    await add({ amountIdr: 2_000, expenseDate: addDays(`${monthOf(today)}-01`, -1) })
    await add({ amountIdr: 4_000, expenseDate: `${monthOf(today)}-01` })
    expect((await list()).totalIdr).toBe(4_000)
    expect((await list(lastMonth)).totalIdr).toBe(3_000)
    expect((await expenses.GET(request('GET', undefined, '?month=2026-13'))).status).toBe(400)
  })
})

describe('access', () => {
  it("keeps one driver out of another's expenses", async () => {
    const id = newId()
    await add({ fromFundIdr: 30_000 }, id)
    session.clerkId = 'sari'
    expect((await list()).expenses).toEqual([])
    expect([(await edit(id, {})).status, (await remove(id)).status, (await add({}, id)).status]).toEqual([
      404, 404, 404,
    ])
    session.clerkId = 'budi'
    expect(await list()).toMatchObject({ expenses: [{ amountIdr: 80_000, fromFundIdr: 30_000 }] })
  })

  it('needs a session and consent', async () => {
    await db.user.updateMany({ data: { consentedAt: null } })
    expect((await add()).status).toBe(403)
    session.clerkId = null
    const answers = await Promise.all([add(), edit(newId(), {}), remove(newId()), expenses.GET(request('GET'))])
    expect(answers.map(({ status }) => status)).toEqual([401, 401, 401, 401])
  })
})
