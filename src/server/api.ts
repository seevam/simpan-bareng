import 'server-only'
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
  return withUser(async (user) => (user.consentedAt ? handler(user) : apiError(403, 'consent_required')))
}
