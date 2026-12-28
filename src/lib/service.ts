import { asRecord, wholeNumber } from './check'
import { MAX_ODOMETER_KM, type BikeType } from './settings'

export const serviceItems = ['engine_oil', 'gear_oil', 'spark_plug', 'air_filter', 'brake_pads', 'v_belt'] as const
export type ServiceItem = (typeof serviceItems)[number]

/**
 * Starting points for a scooter, from published Honda BeAT service schedules. Oil is set below the
 * official 4,000 km because working bikes ride hard. Drivers can change every one of them.
 */
export const defaultIntervalKm: Record<ServiceItem, number> = {
  engine_oil: 3_000,
  gear_oil: 8_000,
  spark_plug: 8_000,
  air_filter: 16_000,
  brake_pads: 16_000,
  v_belt: 20_000,
}

export function itemsFor(bikeType: BikeType): readonly ServiceItem[] {
  return bikeType === 'electric' ? ['brake_pads'] : serviceItems
}

export type ServicePlanInput = { intervalKm: number; doneKm: number | null }

/** `currentKm` is an estimate, so a driver may be a little ahead of it. */
const ESTIMATE_SLACK_KM = 1_000

export function checkServicePlan(
  input: unknown,
  currentKm: number,
): { ok: true; data: ServicePlanInput } | { ok: false; fields: string[] } {
  const raw = asRecord(input)
  const { intervalKm } = raw
  const doneKm = raw.doneKm ?? null
  const fields: string[] = []
  if (!wholeNumber(intervalKm, 100, 100_000)) fields.push('intervalKm')
  if (doneKm !== null && !wholeNumber(doneKm, 0, currentKm + ESTIMATE_SLACK_KM)) fields.push('doneKm')
  return fields.length > 0 ? { ok: false, fields } : { ok: true, data: { intervalKm, doneKm } as ServicePlanInput }
}

export function checkOdometer(input: unknown): number | null {
  const { odometerKm } = asRecord(input)
  return wholeNumber(odometerKm, 0, MAX_ODOMETER_KM) ? odometerKm : null
}

const MIN_RIDES_TO_LEARN = 20

/** Learns how far this driver rides per ride, own trips included. Too few rides keep the old value. */
export function learnKmPerRideTenths(oldTenths: number, addedKm: number, rides: number): number {
  if (rides < MIN_RIDES_TO_LEARN || addedKm <= 0) return oldTenths
  return Math.min(250, Math.max(10, Math.round((addedKm * 10) / rides)))
}

export type ServiceStatus = {
  item: ServiceItem
  intervalKm: number
  doneKm: number | null
  /** Below zero once overdue. Null until the driver says when it was last done. */
  leftKm: number | null
  state: 'unset' | 'ok' | 'soon' | 'due'
}

export function serviceStatus(
  item: ServiceItem,
  intervalKm: number,
  doneKm: number | null,
  currentKm: number,
): ServiceStatus {
  if (doneKm === null) return { item, intervalKm, doneKm, leftKm: null, state: 'unset' }
  const leftKm = Math.min(intervalKm, doneKm + intervalKm - currentKm)
  const soonKm = Math.max(300, intervalKm / 10)
  return { item, intervalKm, doneKm, leftKm, state: leftKm <= 0 ? 'due' : leftKm <= soonKm ? 'soon' : 'ok' }
}

/** Most urgent first, by share of the interval that is left. Items without a start come last. */
export function byUrgency(a: ServiceStatus, b: ServiceStatus): number {
  const share = ({ leftKm, intervalKm }: ServiceStatus) => (leftKm === null ? 2 : leftKm / intervalKm)
  return share(a) - share(b)
}
