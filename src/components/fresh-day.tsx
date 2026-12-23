'use client'

import type { IsoDate } from '@/lib/dates'
import { useFreshDay } from '@/lib/use-fresh-day'

/** For screens without a form: reloads one left open since an earlier day. */
export function FreshDay({ today }: { today: IsoDate }) {
  useFreshDay(today, false)
  return null
}
