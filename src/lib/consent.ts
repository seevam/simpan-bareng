/** Raise this when the consent note says something new. Every driver is then asked again. */
export const CONSENT_VERSION = 2

export function hasConsented(user: { consentedAt: Date | null; consentVersion: number }): boolean {
  return user.consentedAt !== null && user.consentVersion >= CONSENT_VERSION
}
