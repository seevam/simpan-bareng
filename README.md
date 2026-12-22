# Freewheel

Mobile-first web app where Jakarta ojol drivers record repair savings, earnings and bike costs. It records money but never holds or moves it.

Next.js, TypeScript, Tailwind, Postgres with Prisma, next-intl. Clerk sign-in arrives in step 2.

`prototype/` holds the earlier Simpan Bareng app for reference only. Do not deploy it: it creates accounts with published passwords.

## Setup

Needs Node.js 22.12 or newer and Postgres.

```bash
npm install
cp .env.example .env   # then edit the database URLs
npm run db:deploy      # create the tables
npm run dev            # http://localhost:3000
```

## Checks

```bash
npm run lint
npm run typecheck
npm test               # unit tests, no database needed
npm run test:db        # wipes the database in TEST_DATABASE_URL
npm run build
```

## Conventions

- Money is whole rupiah in integers. Format and parse it with `src/lib/money.ts`.
- Dates are Asia/Jakarta days written `YYYY-MM-DD`. Use `src/lib/dates.ts`, never `new Date()` arithmetic.
- The savings balance is calculated from `savings_entries`, never stored.
- All text lives in `messages/id.json` and `messages/en.json`. Say "recorded" or "set aside", never "deposit" or "withdraw".
- Migrations contain CHECK constraints that Prisma does not know about. Read the generated SQL before committing it.
