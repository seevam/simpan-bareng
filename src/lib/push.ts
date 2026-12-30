import { asRecord } from './check'

export type PushInput = { endpoint: string; p256dh: string; auth: string }

/** The browsers' own push services. The server sends requests to these addresses, so no others are taken. */
const pushHosts = [
  /^fcm\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /\.notify\.windows\.com$/,
]

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 1_000 || !URL.canParse(value)) return false
  const { protocol, hostname, port, username } = new URL(value)
  return protocol === 'https:' && !port && !username && pushHosts.some((host) => host.test(hostname))
}

/** Reads what the browser's PushSubscription.toJSON() gives. */
export function checkPush(input: unknown): PushInput | null {
  const { endpoint, keys } = asRecord(input)
  const { p256dh, auth } = asRecord(keys)
  const key = (value: unknown, bytes: number): value is string =>
    typeof value === 'string' && /^[\w-]+=*$/.test(value) && Buffer.from(value, 'base64url').length === bytes
  return isPushEndpoint(endpoint) && key(p256dh, 65) && key(auth, 16) ? { endpoint, p256dh, auth } : null
}
