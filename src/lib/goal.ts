import { addDays, type IsoDate } from './dates'

export const PACE_DAYS = 28
const MIN_DAYS = 7
const MAX_DAYS_AHEAD = 365
/** The "what if" shown to drivers: this much more per ride. */
export const EXTRA_PER_RIDE_IDR = 2_000

export type Pace = {
  /** Set aside in the last `days` days, and the rides in them. */
  addedIdr: number
  rides: number
  days: number
}
export type Forecast = {
  /** Null when it is more than a year away. */
  date: IsoDate | null
  /** The same with EXTRA_PER_RIDE_IDR more, if that makes a difference within a year. */
  withExtra: { date: IsoDate; daysSooner: number | null } | null
}

/** When the goal is reached if the driver keeps going as they have. Null while there is too little to go on. */
export function forecastGoal(leftIdr: number, { addedIdr, rides, days }: Pace, today: IsoDate): Forecast | null {
  if (leftIdr <= 0 || days < MIN_DAYS || addedIdr <= 0) return null
  const daysNeeded = (totalIdr: number) => Math.ceil((leftIdr * days) / totalIdr)
  const asNow = daysNeeded(addedIdr)
  const extra = daysNeeded(addedIdr + rides * EXTRA_PER_RIDE_IDR)
  const reachable = asNow <= MAX_DAYS_AHEAD
  return {
    date: reachable ? addDays(today, asNow) : null,
    withExtra:
      extra < asNow && extra <= MAX_DAYS_AHEAD
        ? { date: addDays(today, extra), daysSooner: reachable ? asNow - extra : null }
        : null,
  }
}
