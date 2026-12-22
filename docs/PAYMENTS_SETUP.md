# Turning on payments (Stripe)

Payments are built but off. While they're off, every feature is free and unlimited. Do these steps in order; the switch is the last one.

## Before you start

- **Accounts must work.** A purchase belongs to an account. Follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md), including a real email sender, or buyers may never get their confirmation link.
- **The coach must work.** `ANTHROPIC_API_KEY` and `CRUXLE_SIGNING_SECRET` have to be set. Checkout refuses to open without them, because the Sprint includes both the coach and the final test.
- **Hosting must allow it.** Vercel's free Hobby plan is for non-commercial use, so move the project to Pro before you charge.
- **Read `/terms` and `/privacy`.** They're plain-language first versions, not legal advice. Check that you agree with the 7-day refund, the age rules and the shutdown refund, and have someone qualified review them.

## 1. Create the table

In Supabase, open **SQL Editor** and run [`supabase/migrations/0002_purchases.sql`](../supabase/migrations/0002_purchases.sql).

## 2. Test with fake money

1. Create a [Stripe](https://dashboard.stripe.com) account and open a sandbox.
2. Copy its secret key (`sk_test_...`).
3. Under **Webhooks**, add a destination for your own account with the **Snapshot** payload, pointing at `https://<your-site>/api/stripe/webhook`, with these events:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `charge.refunded`
4. Copy its signing secret (`whsec_...`).
5. In Vercel, add these for the **Preview** environment only, then redeploy a preview. Point the webhook at that preview's address, and make sure Vercel's deployment protection isn't blocking it.

```
NEXT_PUBLIC_PAYMENTS=on
NEXT_PUBLIC_SUPPORT_EMAIL=you@example.com
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

To test on your own computer instead, put them in `.env.local` and run `stripe listen --all-snapshot --forward-to localhost:3000/api/stripe/webhook`, which prints its own `whsec_` secret.

6. Buy a Sprint with card `4242 4242 4242 4242`, any future date and any CVC. Check that:
   - you land on "Your Sprint is on" and `/account` shows the end date
   - `purchases` in Supabase has one row
   - the webhook shows as delivered in Stripe
   - refunding the payment in Stripe puts the account back on the free plan

## 3. Go live

1. Finish Stripe's account verification, and set the business name and support email buyers see on receipts. Turn on email receipts.
2. Repeat step 2 with the live key and a live webhook, using the **Production** environment. Live and test secrets are different.
3. Redeploy. `NEXT_PUBLIC_` values are built into the page, so a change needs a new deploy.
4. Buy one yourself with a real card, then refund it.

To stop selling, clear `NEXT_PUBLIC_PAYMENTS` and redeploy. That also removes every limit, so nobody who paid loses anything.

## Running it

- **Change the price, length or free sessions:** edit `src/lib/plan.ts`. The site and the checkout both read it. Existing purchases don't change.
- **Discounts and free access:** create a promotion code in Stripe. Buyers type it at checkout; 100% off works.
- **Refunds:** refund the full payment in Stripe and access ends by itself. A partial refund keeps access.
- **Disputes:** handled in Stripe by hand. A dispute alone doesn't end access.

## Before offering a score guarantee

The site used to promise money back if a learner's final score didn't beat their baseline. That's gone, because nobody has measured how often it would pay out. To bring it back: run the pilot ([PILOT_PLAN.md](PILOT_PLAN.md)), pick a bar that almost everyone who does the work beats, have the terms reviewed, then set `GUARANTEE.offered` and write the terms page. Check claims against `assessment_results`, not the browser's copy.
