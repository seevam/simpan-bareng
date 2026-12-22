import { existsSync } from 'node:fs'

/** The tests wipe this database, so refuse anything not clearly named as a test one. */
export function testDatabaseUrl(): string {
  if (!process.env.TEST_DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env')
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('Set TEST_DATABASE_URL to run the database tests (see .env.example)')
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error('TEST_DATABASE_URL must name a database ending in "_test", because the tests wipe it')
  }
  return url
}
