'use client'

import { useEffect } from 'react'
import { todayInJakarta, type IsoDate } from '@/lib/dates'

let sentFor: IsoDate | null = null

/** Tells the server the app was opened, once a day. Purely for our numbers, so failures are ignored. */
export function AppOpened() {
  useEffect(() => {
    const report = () => {
      const today = todayInJakarta()
      if (document.visibilityState !== 'visible' || sentFor === today) return
      sentFor = today
      fetch('/api/opened', { method: 'POST' })
        .then((response) => {
          if (!response.ok) sentFor = null
        })
        .catch(() => {
          sentFor = null
        })
    }
    report()
    document.addEventListener('visibilitychange', report)
    return () => document.removeEventListener('visibilitychange', report)
  }, [])
  return null
}
