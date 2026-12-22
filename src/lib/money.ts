/** Largest amount the integer columns hold. */
export const MAX_IDR = 2_147_483_647
export const DEFAULT_PER_RIDE_IDR = 3_000

/** 28.450 in both languages: drivers read numbers this way whatever the interface language. */
export function formatWholeNumber(value: number): string {
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

export function formatIdr(amount: number): string {
  return `${amount < 0 ? '-' : ''}Rp ${formatWholeNumber(Math.abs(amount))}`
}

/** Reads a whole number as typed, with or without thousands separators ("28.450"). Null if it is not one. */
export function parseWholeNumber(input: string): number | null {
  const text = input.trim()
  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(text)) return null
  const value = Number(text.replace(/[.,]/g, ''))
  return value <= MAX_IDR ? value : null
}

/** As parseWholeNumber, but also accepts a leading "Rp". */
export function parseIdr(input: string): number | null {
  return parseWholeNumber(input.trim().replace(/^rp\.?\s*/i, ''))
}

/** Suggested saving = rides × amount per ride. */
export function suggestedSaving(rides: number, perRideIdr: number): number {
  return rides * perRideIdr
}
