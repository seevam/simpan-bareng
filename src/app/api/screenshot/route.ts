import { asRecord } from '@/lib/check'
import { getDb } from '@/lib/db'
import { apiError, withDriver } from '@/server/api'
import { getReader, readScreenshot, takeTurn } from '@/server/screenshot'

export const maxDuration = 60

const MAX_BASE64 = 2_000_000

export function POST(request: Request) {
  return withDriver(async (user) => {
    if (!getReader()) return apiError(404, 'not_found')
    const { image } = asRecord(await request.json().catch(() => null))
    // Every JPEG starts with FF D8 FF, which is "/9j/" in base64. The phone converts to JPEG first.
    const good = typeof image === 'string' && image.length <= MAX_BASE64 && /^\/9j\/[A-Za-z0-9+/]+=*$/.test(image)
    if (!good) return apiError(400, 'invalid', { fields: ['image'] })
    if (!(await takeTurn(getDb(), user.id))) return apiError(400, 'invalid', { fields: ['limit'] })
    try {
      return Response.json(await readScreenshot(image))
    } catch (error) {
      console.error('Reading a screenshot failed', error)
      return apiError(502, 'reader_failed')
    }
  })
}
