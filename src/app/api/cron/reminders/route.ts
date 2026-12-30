import { createHash, timingSafeEqual } from 'node:crypto'
import { getDb } from '@/lib/db'
import { apiError } from '@/server/api'
import { getPushKeys, sendPush } from '@/server/push'
import { sendReminders } from '@/server/reminders'

export const maxDuration = 60

const hash = (text: string) => createHash('sha256').update(text).digest()

/** Called once a day by Vercel (see vercel.json), which sends CRON_SECRET along. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const given = request.headers.get('authorization') ?? ''
  if (!secret || !timingSafeEqual(hash(given), hash(`Bearer ${secret}`))) return apiError(401, 'signed_out')
  if (!getPushKeys()) return Response.json({ skipped: 'VAPID keys are not set' })
  return Response.json(await sendReminders(getDb(), sendPush))
}
