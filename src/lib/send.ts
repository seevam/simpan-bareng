export type SendResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; reason: 'connection' | 'server' | 'signedOut' }
  | { ok: false; reason: 'invalid'; fields: string[] }
  | { ok: false; reason: 'notFound' }
  /** The savings balance would have gone this far below zero. */
  | { ok: false; reason: 'insufficient'; shortfallIdr: number }

/** Gets a new session token from Clerk. Null means the driver really is signed out. */
export type RenewSession = () => Promise<string | null>

/** Long enough for a slow mobile connection, short enough that the driver is not left waiting. */
const TIMEOUT_MS = 15_000

async function sendOnce(method: string, path: string, body: unknown, timeoutMs: number): Promise<SendResult> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch {
    return { ok: false, reason: 'connection' }
  }
  if (response.status === 401) return { ok: false, reason: 'signedOut' }
  const data = await response.json().catch(() => null)
  if (response.ok) return { ok: true, data: data ?? {} }
  if (response.status === 404) return { ok: false, reason: 'notFound' }
  if (response.status === 409 && typeof data?.shortfallIdr === 'number') {
    return { ok: false, reason: 'insufficient', shortfallIdr: data.shortfallIdr }
  }
  if (response.status === 400 && Array.isArray(data?.fields)) {
    return { ok: false, reason: 'invalid', fields: data.fields }
  }
  return { ok: false, reason: 'server' }
}

/**
 * Sends a change. Clerk's session tokens last a minute and are renewed in the background, which
 * stops while the phone sleeps. So "signed out" may only mean an old token: renew it and try once more.
 */
export async function send(
  renewSession: RenewSession,
  method: string,
  path: string,
  body?: unknown,
  renewTimeoutMs = TIMEOUT_MS,
  timeoutMs = TIMEOUT_MS,
): Promise<SendResult> {
  const first = await sendOnce(method, path, body, timeoutMs)
  if (first.ok || first.reason !== 'signedOut') return first

  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    // Clerk waits without end if its script never loaded.
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Timed out')), renewTimeoutMs)
    })
    if ((await Promise.race([renewSession(), timeout])) === null) return first
  } catch {
    return { ok: false, reason: 'connection' }
  } finally {
    clearTimeout(timer)
  }
  return sendOnce(method, path, body, timeoutMs)
}
