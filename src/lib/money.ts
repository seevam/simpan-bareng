/** Largest amount the integer columns hold. */
export const MAX_IDR = 2_147_483_647
export const DEFAULT_PER_RIDE_IDR = 3_000

/** Rp 300.000 in both languages: drivers read rupiah this way whatever the interface language. */
export function formatIdr(amount: number): string {
  const digits = Math.abs(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${amount < 0 ? '-' : ''}Rp ${digits}`
}

/** Reads what a driver typed ("36.000", "Rp 36000"). Returns null if it is not a whole, storable amount. */
export function parseIdr(input: string): number | null {
  const text = input.trim().replace(/^rp\.?\s*/i, '')
  if (!/^(\d+|\d{1,3}([.,]\d{3})+)$/.test(text)) return null
  const amount = Number(text.replace(/[.,]/g, ''))
  return amount <= MAX_IDR ? amount : null
}

/** Suggested saving = rides × amount per ride. */
export function suggestedSaving(rides: number, perRideIdr: number): number {
  return rides * perRideIdr
}
