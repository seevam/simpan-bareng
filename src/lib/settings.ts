import { MAX_IDR } from './money'

export const bikeTypes = ['petrol', 'electric'] as const
export type BikeType = (typeof bikeTypes)[number]

export type SettingsInput = {
  bikeModel: string
  bikeType: BikeType
  odometerKm: number
  goalIdr: number
  perRideIdr: number
}
export type SettingsField = keyof SettingsInput

export const MAX_BIKE_MODEL_LENGTH = 60
const MAX_ODOMETER_KM = 2_000_000
/** Well above any real saving per ride, so it only catches typing mistakes. */
const MAX_PER_RIDE_IDR = 1_000_000

function wholeNumber(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max
}

/** Runs in the form for quick feedback and on the server as the real check. */
export function checkSettings(
  input: unknown,
): { ok: true; data: SettingsInput } | { ok: false; fields: SettingsField[] } {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
  const bikeModel = typeof raw.bikeModel === 'string' ? raw.bikeModel.trim() : ''
  const { bikeType, odometerKm, goalIdr, perRideIdr } = raw

  const fields: SettingsField[] = []
  if (!bikeModel || bikeModel.length > MAX_BIKE_MODEL_LENGTH) fields.push('bikeModel')
  if (!bikeTypes.includes(bikeType as BikeType)) fields.push('bikeType')
  if (!wholeNumber(odometerKm, 0, MAX_ODOMETER_KM)) fields.push('odometerKm')
  if (!wholeNumber(goalIdr, 1, MAX_IDR)) fields.push('goalIdr')
  if (!wholeNumber(perRideIdr, 1, MAX_PER_RIDE_IDR)) fields.push('perRideIdr')
  if (fields.length > 0) return { ok: false, fields }

  return { ok: true, data: { bikeModel, bikeType, odometerKm, goalIdr, perRideIdr } as SettingsInput }
}
