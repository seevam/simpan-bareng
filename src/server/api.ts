import 'server-only'
import { hasConsented } from '@/lib/consent'
import { EntryNotFound, InsufficientBalance } from './savings'
import { getUser } from './session'

type ApiUser = NonNullable<Awaited<ReturnType<typeof getUser>>>

export function apiError(status: number, error: string, extra?: object) {
  return Response.json({ error, ...extra }, { status })
}

/** Runs a handler for the signed-in user, or answers 401. */
export async function withUser(handler: (user: ApiUser) => Promise<Response>): Promise<Response> {
  const user = await getUser()
  return user ? handler(user) : apiError(401, 'signed_out')
}

/** As withUser, but answers 403 until the driver has accepted the consent note. */
export async function withConsent(handler: (user: ApiUser) => Promise<Response>): Promise<Response> {
  return withUser(async (user) => (hasConsented(user) ? handler(user) : apiError(403, 'consent_required')))
}

/** Runs a change to the savings and turns its known failures into answers. */
export async function answerSavings(change: () => Promise<object>): Promise<Response> {
  try {
    return Response.json(await change())
  } catch (error) {
    if (error instanceof InsufficientBalance) {
      return apiError(409, 'insufficient_balance', { shortfallIdr: error.shortfallIdr })
    }
    if (error instanceof EntryNotFound) return apiError(404, 'not_found')
    throw error
  }
}

/** As withConsent, but answers 409 until setup is finished. */
export async function withDriver(
  handler: (user: ApiUser & { settings: NonNullable<ApiUser['settings']> }) => Promise<Response>,
): Promise<Response> {
  return withConsent(async ({ settings, ...user }) =>
    settings ? handler({ ...user, settings }) : apiError(409, 'setup_required'),
  )
}
