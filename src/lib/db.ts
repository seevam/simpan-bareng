import 'server-only'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '@/generated/prisma/client'

// Next.js reloads modules in development; keep one client so connections do not pile up.
const globalForDb = globalThis as unknown as { db?: PrismaClient }

function createClient() {
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is not set')
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
}

/** Connects on first use, so the build does not need a database. */
export function getDb(): PrismaClient {
  return (globalForDb.db ??= createClient())
}
