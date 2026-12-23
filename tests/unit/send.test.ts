import { afterEach, describe, expect, it, vi } from 'vitest'
import { send } from '@/lib/send'

function answers(...list: (Response | Error)[]) {
  const fetch = vi.fn(async () => {
    const next = list.shift()
    if (!next || next instanceof Error) throw next ?? new Error('No more answers')
    return next
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}
const json = (status: number, body: object = {}) => Response.json(body, { status })
afterEach(() => vi.unstubAllGlobals())

describe('send', () => {
  it('renews an old session token and tries once more', async () => {
    const fetch = answers(json(401), json(200, { balanceIdr: 5 }))
    const renew = vi.fn(async () => 'new-token')
    expect(await send(renew, 'PUT', '/x', { a: 1 })).toEqual({ ok: true, data: { balanceIdr: 5 } })
    expect(renew).toHaveBeenCalledTimes(1)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('says signed out only when Clerk agrees', async () => {
    const fetch = answers(json(401))
    expect(await send(async () => null, 'PUT', '/x')).toEqual({ ok: false, reason: 'signedOut' })
    expect(fetch).toHaveBeenCalledTimes(1)
    answers(json(401), json(401))
    expect(await send(async () => 'token', 'PUT', '/x')).toEqual({ ok: false, reason: 'signedOut' })
  })

  it('blames the connection when the token cannot be renewed', async () => {
    answers(json(401))
    const offline = async () => Promise.reject(new Error('offline'))
    expect(await send(offline, 'PUT', '/x')).toEqual({ ok: false, reason: 'connection' })
    answers(json(401))
    const never = () => new Promise<string>(() => {})
    expect(await send(never, 'PUT', '/x', undefined, 20)).toEqual({ ok: false, reason: 'connection' })
  })

  it('does not renew for other answers', async () => {
    const renew = vi.fn(async () => 'token')
    const cases: [Response | Error, object][] = [
      [new Error('offline'), { ok: false, reason: 'connection' }],
      [json(500), { ok: false, reason: 'server' }],
      [json(404), { ok: false, reason: 'notFound' }],
      [json(400, { fields: ['rides'] }), { ok: false, reason: 'invalid', fields: ['rides'] }],
      [json(409, { shortfallIdr: 7 }), { ok: false, reason: 'insufficient', shortfallIdr: 7 }],
    ]
    for (const [answer, result] of cases) {
      answers(answer)
      expect(await send(renew, 'PUT', '/x')).toEqual(result)
    }
    expect(renew).not.toHaveBeenCalled()
  })
})
