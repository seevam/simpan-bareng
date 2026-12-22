'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { todayInJakarta, type IsoDate } from './dates'

/**
 * Phones keep a page open for days. When the driver comes back to one that still shows an
 * earlier day as "today", reload it, unless they have typed something that would be lost.
 */
export function useFreshDay(shownToday: IsoDate, hasUnsavedInput: boolean) {
  const router = useRouter()
  useEffect(() => {
    if (hasUnsavedInput) return
    const check = () => {
      if (document.visibilityState === 'visible' && todayInJakarta() !== shownToday) router.refresh()
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [router, shownToday, hasUnsavedInput])
}
