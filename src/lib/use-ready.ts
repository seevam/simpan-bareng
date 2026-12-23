'use client'

import { useSyncExternalStore } from 'react'

const never = () => () => {}

/**
 * False until the page's scripts run. On a slow connection the page shows seconds earlier, and a form
 * sent in that time would reload the page and lose what was typed.
 */
export function useReady() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  )
}
