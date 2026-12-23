import { existsSync } from 'node:fs'
import { defineConfig } from 'prisma/config'

if (existsSync('.env')) process.loadEnvFile('.env')

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Read directly, not with env(), so `prisma generate` works without a database.
  datasource: { url: process.env.DIRECT_URL || process.env.DATABASE_URL || '' },
})
