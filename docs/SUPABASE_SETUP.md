# Turning on accounts (Supabase)

Accounts are optional. Without them, Cruxle works fully and keeps progress in the browser. With them, learners can sign in with Google, GitHub or an emailed link, and their progress, streak and test scores follow them to any device.

About 15 minutes, all on the Supabase free tier.

## 1. Create the project

1. Go to [supabase.com](https://supabase.com), sign in, and create a new project (any name, a strong database password, the region closest to your users).
2. When it's ready, open **SQL Editor**, paste the whole of [`supabase/migrations/0001_init.sql`](../supabase/migrations/0001_init.sql), and run it. It creates two tables, both locked down with row-level security:
   - `learner_state`: one row per learner holding their progress. Each learner can read and write only their own row.
   - `assessment_results`: baseline and final scores. Learners can read their own, but only the server can write, and only after checking the score's signed receipt.

## 2. Copy the keys

Open **Project Settings > API Keys** (and **Data API** for the URL) and add these to `.env.local`, or to your host's environment variables (Vercel: Project > Settings > Environment Variables):

```
NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
```

- The publishable key is safe in the browser; row-level security is what protects the data.
- The secret key bypasses row-level security. It's only read on the server (`src/lib/supabase/server.ts`), never sent to browsers. Don't commit it.
- Older projects show an "anon" and a "service_role" key instead. Those work too: put them in `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.

Redeploy (or restart `npm run dev`) after adding them: the public values are built into the page.

## 3. Tell Supabase where the app lives

**Authentication > URL Configuration**:

- **Site URL**: your production URL, e.g. `https://cruxle.app`.
- **Redirect URLs**: add `https://cruxle.app/auth/callback` and, for local development, `http://localhost:3000/auth/callback`. (Vercel preview deployments: `https://*-<your-team>.vercel.app/auth/callback`.)

## 4. Sign-in methods

**Email links** work out of the box. Supabase's built-in email sender is rate-limited and meant for testing, so before launch set up a real sender under **Authentication > Emails > SMTP Settings** (Resend, Postmark or SES all work).

**Google** (Authentication > Sign In / Providers > Google):

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an OAuth client ID of type *Web application*.
2. Authorized redirect URI: the callback URL Supabase shows on the Google provider page (`https://<your-project>.supabase.co/auth/v1/callback`).
3. Paste the client ID and secret into Supabase and enable the provider.

**GitHub** (Authentication > Sign In / Providers > GitHub):

1. GitHub > Settings > Developer settings > OAuth Apps > New OAuth App.
2. Homepage URL: your site. Authorization callback URL: the same Supabase callback URL as above.
3. Paste the client ID and a new client secret into Supabase and enable the provider.

A provider that isn't enabled shows an error when its button is pressed; nothing else breaks.

## 5. Check it

1. Open `/login`, sign in, and you land back where you were. The header shows your account with a green dot once progress is saved.
2. Do a Daily Crux, then in another browser sign in with the same account: the result is there.
3. In Supabase, **Table Editor > learner_state** has your row.

## How sync works

- Progress is still local-first: everything works offline and signed out.
- When signed in, the app checks the saved copy's timestamp on sign-in, when the tab comes back into view, and a few seconds after any change. If the saved copy changed, it downloads and **merges** it (`src/lib/engine/merge.ts`): logs are combined, the more-practiced skill estimate wins, the first baseline and final are kept. Then it uploads if anything is new. Two devices can't erase each other's work.
- Signing in on a browser that already has progress merges that progress into the account, so practicing before signing up is never wasted.
- "Erase progress" on the Progress page erases it on every device: the reset is recorded, and other devices keep only what they did after it.
- Baseline and final scores are also sent to `/api/results`, which verifies the HMAC-signed receipt from grading (`CRUXLE_SIGNING_SECRET`) before storing them. Each account gets one baseline and one final; a final must use the other test form and come after the baseline; a receipt can be saved to only one account. This table is what the refund guarantee should be checked against.

## Later

- The whole learner model is one JSON row (capped at 4 MB). Past a year of daily use, move the logs (`attempts`, `pathLog`) to their own tables so uploads stay small.
- Deleting an account in **Authentication > Users** deletes its rows too (`on delete cascade`).
