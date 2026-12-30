# Launch guide

Work from top to bottom. Steps 1 to 3 can start before the domain is ready.

## 1. Database (Neon)

1. Create a project in the Singapore region, close to Jakarta and to the app.
2. Copy two connection strings: the **pooled** one (`-pooler` in the host name) and the **direct** one.
3. Create the tables from your computer. Put the direct string in `.env` as `DIRECT_URL`, then:

   ```bash
   npm run db:deploy
   ```

Run that again **before** deploying any version with new files in `prisma/migrations`. The new version fails on the old tables.

If the first tables were made by pasting SQL instead, run `npx prisma migrate resolve --applied 20261222000000_init` once first.

Neon's free plan can only go back 6 hours. Use a paid plan, or export the data regularly, once real drivers depend on it.

## 2. Hosting (Vercel)

1. Import the GitHub repository. Leave the build settings alone; `vercel.json` already picks Singapore.
2. Add the variables below under Settings > Environment Variables, for **Production** only.
3. Give **Preview** its own test database and the Clerk development keys, so trying out a branch never touches drivers' data.

| Variable | Production value |
|---|---|
| `DATABASE_URL` | Neon pooled string |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk production, starts with `pk_live_` |
| `CLERK_SECRET_KEY` | Clerk production, starts with `sk_live_` |
| `CLERK_WEBHOOK_SIGNING_SECRET` | From step 4 |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | `/sign-up` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Optional, for reminders. Run `npx web-push generate-vapid-keys` once and keep the pair |
| `VAPID_SUBJECT` | Optional, for reminders. `mailto:` and a team address |
| `CRON_SECRET` | Optional, for reminders. A long random text |
| `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Optional, for reading screenshots. Set a monthly spending limit in the Claude Console |

The build copies the `NEXT_PUBLIC_` values into the app, so deploy again after changing them.

Vercel's free Hobby plan is for personal, non-commercial use only. Freewheel probably needs Pro.

## 3. Domain

Buy it, add it in Vercel under Settings > Domains, and set the DNS records shown there. DNS can take up to 48 hours.

## 4. Sign-in (Clerk production)

1. Create a production instance for the domain and add the DNS records Clerk lists. It cannot use a `vercel.app` address.
2. Turn on Google and email verification code. Turn off password and phone.
3. Google needs **your own** OAuth client in production; the shared one only works in development. Create it in Google Cloud, enter it in Clerk, and set its publishing status to "In production". Google may review the app name and logo, so start early. Email codes work without it.
4. Add a webhook to `https://YOUR-DOMAIN/api/webhooks/clerk` for `user.created`, `user.updated` and `user.deleted`. Put its signing secret in Vercel and deploy again.
5. Replace the secret key and the webhook signing secret that were once shared over chat and in a call. Put the new ones in Vercel and deploy again.

## 5. Check the live site

- [ ] Sign up with Google, and with an email code. Try both languages.
- [ ] On a phone set to English, choose ID. Every page and the sign-in box stay in Indonesian after a refresh and a new sign-in.
- [ ] Save the first log of the day and get 5 Gears. Saving again adds none.
- [ ] Accept the note, finish setup, save a log, a cost and feedback.
- [ ] Leave the phone locked for 5 minutes on an open form, then save. It should save without asking to sign in.
- [ ] Turn on the reminder in Profile on an Android phone, leave the day unlogged, and get the notification that evening.
- [ ] Fill in a log from a real screenshot of each driver app, and compare the numbers.
- [ ] Share the weekly picture to WhatsApp.
- [ ] Clerk's webhook page shows successful deliveries.
- [ ] Delete that account in Profile. It is gone from Clerk and from the `users` table.
- [ ] Mark team and test accounts (see the README) and open `/admin`.

## 6. Before inviting drivers

- [ ] A new driver gets from the link to a first log in under 3 minutes on an Android phone
- [ ] A daily log takes under 30 seconds
- [ ] A native speaker has read every Indonesian screen
- [ ] The consent note is checked against Indonesia's personal data protection law
- [ ] 2 or 3 drivers have used it for a few days

## If something goes wrong

- **A bad release:** in Vercel, open Deployments and promote the previous one. This does not undo database changes.
- **"Ada gangguan" on every page:** check Vercel's logs and Neon's status. Records already saved are safe.
- **Drivers cannot sign in:** check Clerk's status page and that the keys in Vercel are the production ones.
