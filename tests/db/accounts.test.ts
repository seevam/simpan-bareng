import { createHmac } from 'node:crypto'
import { ClerkAPIResponseError } from '@clerk/nextjs/errors'
import { NextRequest } from 'next/server'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { testDatabaseUrl } from './url'

// Only Clerk is faked: who is signed in, and which users exist there.
const clerk = vi.hoisted(() => ({
  signedIn: null as string | null,
  users: new Map<string, string | null>(),
  down: false,
}))
vi.mock('@clerk/nextjs/server', () => {
  const find = (id: string) => {
    if (clerk.down) throw new Error('Clerk is unreachable')
    if (!clerk.users.has(id)) throw new ClerkAPIResponseError('Not found', { data: [], status: 404 })
    return { fullName: clerk.users.get(id) }
  }
  return {
    auth: async () => ({ userId: clerk.signedIn }),
    clerkClient: async () => ({
      users: {
        getUser: async (id: string) => find(id),
        deleteUser: async (id: string) => {
          find(id)
          clerk.users.delete(id)
        },
      },
    }),
  }
})

const secret = Buffer.from('a-test-webhook-secret')
process.env.DATABASE_URL = testDatabaseUrl()
process.env.CLERK_WEBHOOK_SIGNING_SECRET = `whsec_${secret.toString('base64')}`

const { getDb } = await import('@/lib/db')
const settings = await import('@/app/api/settings/route')
const consent = await import('@/app/api/consent/route')
const account = await import('@/app/api/account/route')
const webhook = await import('@/app/api/webhooks/clerk/route')
const db = getDb()

const beat = { bikeModel: 'Honda Beat', bikeType: 'petrol', odometerKm: 28_450, goalIdr: 1_000_000, perRideIdr: 3_000 }
const put = (body: unknown) =>
  settings.PUT(new Request('http://test/api/settings', { method: 'PUT', body: JSON.stringify(body) }))
const eventNames = async () => (await db.event.findMany({ orderBy: { createdAt: 'asc' } })).map(({ name }) => name)

function signIn(clerkId: string, name: string | null = null) {
  clerk.users.set(clerkId, name)
  clerk.signedIn = clerkId
}

function sendWebhook(type: string, id: string, { forged = false } = {}) {
  const body = JSON.stringify({ type, object: 'event', data: { id, object: 'user' } })
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = createHmac('sha256', forged ? 'wrong' : secret)
    .update(`msg_1.${timestamp}.${body}`)
    .digest('base64')
  return webhook.POST(
    new NextRequest('http://test/api/webhooks/clerk', {
      method: 'POST',
      body,
      headers: { 'svix-id': 'msg_1', 'svix-timestamp': String(timestamp), 'svix-signature': `v1,${signature}` },
    }),
  )
}

beforeEach(async () => {
  await db.user.deleteMany()
  clerk.users.clear()
  clerk.signedIn = null
  clerk.down = false
})
afterAll(() => db.$disconnect())

describe('signing up', () => {
  it('creates the user on the first request when the webhook is late', async () => {
    signIn('budi', 'Budi Santoso')
    expect(await (await settings.GET()).json()).toEqual({ language: 'id', settings: null })
    expect((await sendWebhook('user.created', 'budi')).status).toBe(200)
    expect(await db.user.findMany()).toMatchObject([{ clerkId: 'budi', name: 'Budi Santoso' }])
    expect(await eventNames()).toEqual(['signup_completed'])
  })

  it('creates one user when the webhook and several requests arrive together', async () => {
    signIn('budi')
    const answers = await Promise.all([
      sendWebhook('user.created', 'budi'),
      settings.GET(),
      settings.GET(),
      settings.GET(),
    ])
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200, 200])
    expect(await db.user.count()).toBe(1)
    expect(await eventNames()).toEqual(['signup_completed'])
  })

  it('answers 401 when signed out', async () => {
    const answers = await Promise.all([settings.GET(), put(beat), consent.POST(), account.DELETE()])
    expect(answers.map(({ status }) => status)).toEqual([401, 401, 401, 401])
  })
})

describe('webhook', () => {
  it('rejects a forged signature', async () => {
    signIn('budi')
    await settings.GET()
    expect((await sendWebhook('user.deleted', 'budi', { forged: true })).status).toBe(400)
    expect(await db.user.count()).toBe(1)
  })

  it('updates the name and deletes the user', async () => {
    signIn('budi', 'Budi')
    await settings.GET()
    clerk.users.set('budi', 'Budi S')
    await sendWebhook('user.updated', 'budi')
    expect(await db.user.findFirst()).toMatchObject({ name: 'Budi S' })
    await sendWebhook('user.deleted', 'budi')
    expect(await db.user.count()).toBe(0)
  })

  it('does not bring back a deleted user when an old event arrives late', async () => {
    expect((await sendWebhook('user.created', 'gone')).status).toBe(200)
    expect(await db.user.count()).toBe(0)
  })
})

describe('setup', () => {
  it('needs consent first, and keeps the first consent time', async () => {
    signIn('budi')
    expect((await put(beat)).status).toBe(403)
    await consent.POST()
    const first = (await db.user.findFirstOrThrow()).consentedAt
    await consent.POST()
    expect(first).toBeInstanceOf(Date)
    expect((await db.user.findFirstOrThrow()).consentedAt).toEqual(first)
  })

  it('saves, updates and counts setup once, even when a retry overlaps', async () => {
    signIn('budi')
    await consent.POST()
    const answers = await Promise.all([put(beat), put(beat), put(beat)])
    expect(answers.map(({ status }) => status)).toEqual([200, 200, 200])
    await put({ ...beat, perRideIdr: 5_000, language: 'en' })
    expect(await (await settings.GET()).json()).toEqual({ language: 'en', settings: { ...beat, perRideIdr: 5_000 } })
    expect(await eventNames()).toEqual(['signup_completed', 'setup_completed'])
  })

  it('names the bad fields', async () => {
    signIn('budi')
    await consent.POST()
    const answer = await put({ ...beat, goalIdr: 0 })
    expect(answer.status).toBe(400)
    expect(await answer.json()).toEqual({ error: 'invalid', fields: ['goalIdr'] })
  })

  it('only ever touches the signed-in driver', async () => {
    signIn('budi')
    await consent.POST()
    await put(beat)
    const budi = await db.user.findFirstOrThrow()
    signIn('sari')
    await consent.POST()
    await put({ ...beat, bikeModel: 'Vario', userId: budi.id, id: budi.id })
    expect(await db.driverSettings.findUnique({ where: { userId: budi.id } })).toMatchObject({
      bikeModel: 'Honda Beat',
    })
    expect((await (await settings.GET()).json()).settings.bikeModel).toBe('Vario')
  })
})

describe('deleting an account', () => {
  it('removes it from Clerk and the database, leaves others, and stays gone', async () => {
    signIn('sari')
    await settings.GET()
    signIn('budi')
    await consent.POST()
    await put(beat)
    expect((await account.DELETE()).status).toBe(200)
    // The session token outlives the account for up to a minute.
    expect((await settings.GET()).status).toBe(401)
    expect((await account.DELETE()).status).toBe(200)
    expect([...clerk.users.keys()]).toEqual(['sari'])
    expect(await db.user.findMany()).toMatchObject([{ clerkId: 'sari' }])
    expect(await db.driverSettings.count()).toBe(0)
  })

  it('keeps the data if Clerk cannot be reached, so the driver can retry', async () => {
    signIn('budi')
    await settings.GET()
    clerk.down = true
    await expect(account.DELETE()).rejects.toThrow('unreachable')
    expect(await db.user.count()).toBe(1)
  })
})

it('asks a driver who accepted an older consent note again', async () => {
  signIn('budi')
  await consent.POST()
  await db.user.updateMany({ data: { consentVersion: 1, consentedAt: new Date('2026-12-01') } })
  expect((await put(beat)).status).toBe(403)
  await consent.POST()
  expect((await put(beat)).status).toBe(200)
  expect((await db.user.findFirstOrThrow()).consentedAt!.getFullYear()).toBe(new Date().getFullYear())
})
