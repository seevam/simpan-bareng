# Freewheel

Mobile-first web app where Jakarta ojol drivers record repair savings, earnings and bike costs. It records money but never holds or moves it.

Next.js, TypeScript, Tailwind, Postgres with Prisma, next-intl, Clerk.

`prototype/` holds the earlier Simpan Bareng app for reference only. Do not deploy it: it creates accounts with published passwords.

To put it online, follow [docs/LAUNCH.md](docs/LAUNCH.md).

## Setup

Needs Node.js 22.12 or newer and Postgres.

```bash
npm install
cp .env.example .env   # then fill in the database URLs and Clerk keys
npm run db:deploy      # create the tables
npm run dev            # http://localhost:3000
```

### Clerk

In the [Clerk dashboard](https://dashboard.clerk.com):

1. Turn on Google and email verification code. Turn off password and phone.
2. Copy the development API keys into `.env`.
3. Once the app has a public address, add a webhook to `/api/webhooks/clerk` for `user.created`, `user.updated` and `user.deleted`, and set its signing secret. Sign-up works locally without it.

### Optional features

Both stay hidden until their variables in `.env.example` are set.

- **Evening reminders** need the `VAPID_` keys and `CRON_SECRET`. Vercel calls `/api/cron/reminders` once a day, between 20:00 and 21:00 in Jakarta.
- **Filling in the log from a screenshot** needs `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL`. A driver can read 5 pictures a day.

### Team accounts

Sign up in the app first, then run SQL on the database. `clerk_id` is the user ID in the Clerk dashboard.

```sql
-- Opens /admin, linked from Profile. Admins are left out of the usage numbers.
UPDATE users SET role = 'admin' WHERE clerk_id = 'user_...';
-- Test drivers are left out too, and their feedback is hidden.
UPDATE users SET is_test = true WHERE clerk_id = 'user_...';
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

- Every page calls `requireUser` or `requireDriver`, and every API handler uses `withUser`, `withConsent` or `withDriver`. `src/proxy.ts` only reads the session; it protects nothing.
- The user always comes from the session, never from the request body.
- Send changes from the browser with `useSend`, and keep what the driver typed when it fails.
- Money is whole rupiah in integers. Format and parse it with `src/lib/money.ts`.
- Dates are Asia/Jakarta days written `YYYY-MM-DD`. Use `src/lib/dates.ts`, never `new Date()` arithmetic.
- The savings balance is calculated from `savings_entries`, never stored. Every write to that table goes through `changeSavings` in `src/server/savings.ts`, which locks the driver and rejects a balance below zero.
- All text lives in `messages/id.json` and `messages/en.json`. Say "recorded" or "set aside", never "deposit" or "withdraw".
- The odometer between readings is an estimate: the last reading plus rides times the driver's own distance per ride. Say "about" wherever it is shown.
- When the consent note changes in meaning, raise `CONSENT_VERSION` in `src/lib/consent.ts`. Every driver is then asked again.
- Service prices are shown only when at least 5 drivers recorded one. Do not lower that: it keeps them anonymous.
- Migrations contain CHECK constraints that Prisma does not know about. Read the generated SQL before committing it.
