import { clerkMiddleware } from '@clerk/nextjs/server'

// Reads the session only. Each page and API handler checks access itself (src/server/session.ts),
// so a route missed by the matcher below is never left open.
export default clerkMiddleware()

export const config = {
  matcher: ['/((?!_next|.*\\.(?:svg|png|jpg|webp|ico|webmanifest|txt|js|css)$).*)', '/api/(.*)'],
}
