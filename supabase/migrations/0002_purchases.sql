-- Sprint purchases. Run after 0001_init.sql, in the Supabase SQL editor
-- (or `supabase db push`). Safe to run again.
--
-- Written only by the server (secret key), after it has checked the payment with
-- Stripe. Learners can read their own rows; there is deliberately no insert, update
-- or delete policy, so no browser can give itself access.
create table if not exists public.purchases (
  id                     bigint generated always as identity primary key,
  -- Deleting an account keeps the sales record but unlinks it from the person.
  user_id                uuid references auth.users (id) on delete set null,
  stripe_session_id      text not null unique,
  stripe_payment_intent  text unique,
  amount_cents           integer not null check (amount_cents >= 0),
  currency               text not null,
  livemode               boolean not null,
  starts_at              timestamptz not null,
  access_until           timestamptz not null check (access_until > starts_at),
  refunded_at            timestamptz,
  created_at             timestamptz not null default now()
);

create index if not exists purchases_user_idx on public.purchases (user_id);

alter table public.purchases enable row level security;

drop policy if exists "Learners read their own purchases" on public.purchases;
create policy "Learners read their own purchases"
  on public.purchases for select to authenticated
  using ((select auth.uid()) = user_id);
