'use client'

import { useState } from 'react'

export type SendResult =
  | { ok: true }
  | { ok: false; reason: 'connection' | 'server' | 'signedOut' }
  | { ok: false; reason: 'invalid'; fields: string[] }

/** Long enough for a slow mobile connection, short enough that the driver is not left waiting. */
const TIMEOUT_MS = 15_000

async function send(method: string, path: string, body?: unknown): Promise<SendResult> {
  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    return { ok: false, reason: 'connection' }
  }
  if (response.ok) return { ok: true }
  if (response.status === 401) return { ok: false, reason: 'signedOut' }
  const data = await response.json().catch(() => null)
  if (response.status === 400 && Array.isArray(data?.fields)) {
    return { ok: false, reason: 'invalid', fields: data.fields }
  }
  return { ok: false, reason: 'server' }
}

/** Sends a change and tracks it. A failure never touches the form, so the driver can just try again. */
export function useSend() {
  const [sending, setSending] = useState(false)
  return {
    sending,
    async send(method: string, path: string, body?: unknown) {
      setSending(true)
      try {
        return await send(method, path, body)
      } finally {
        setSending(false)
      }
    },
  }
}
