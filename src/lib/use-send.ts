'use client'

import { useAuth } from '@clerk/nextjs'
import { useState } from 'react'
import { send, type SendResult } from './send'

export type GeneralFailure = 'connection' | 'server' | 'signedOut'

/** For forms where only these three can sensibly happen. */
export function generalFailure(result: Extract<SendResult, { ok: false }>): GeneralFailure {
  return result.reason === 'connection' || result.reason === 'signedOut' ? result.reason : 'server'
}

/** Sends a change and tracks it. A failure never touches the form, so the driver can just try again. */
export function useSend() {
  const { getToken } = useAuth()
  const [sending, setSending] = useState(false)
  return {
    sending,
    async send(method: string, path: string, body?: unknown, timeoutMs?: number) {
      setSending(true)
      try {
        return await send(() => getToken({ skipCache: true }), method, path, body, undefined, timeoutMs)
      } finally {
        setSending(false)
      }
    },
  }
}
