import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const path = (file: string) => fileURLToPath(new URL(file, import.meta.url))
// `server-only` throws outside a Next.js server build, so tests swap in an empty module.
const resolve = { alias: { '@': path('./src'), 'server-only': path('./tests/support/empty.ts') } }

export default defineConfig({
  test: {
    projects: [
      { resolve, test: { name: 'unit', include: ['tests/unit/**/*.test.ts'] } },
      {
        resolve,
        test: {
          name: 'db',
          include: ['tests/db/**/*.test.ts'],
          globalSetup: 'tests/db/setup.ts',
          // The files share one database.
          fileParallelism: false,
        },
      },
    ],
  },
})
