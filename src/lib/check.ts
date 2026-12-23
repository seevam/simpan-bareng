// Small checks shared by the forms and the server.

export function asRecord(input: unknown): Record<string, unknown> {
  return (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
}

export function wholeNumber(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)
}

/** Trims text, and drops the null character, which Postgres cannot store. Anything else becomes ''. */
export function cleanText(value: unknown): string {
  return typeof value === 'string' ? value.replaceAll('\0', '').trim() : ''
}
