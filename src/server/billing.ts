import "server-only";
/**
 * Payments. Stripe hosts the checkout page, so card numbers never touch this app.
 * `fulfillCheckout` is the one place that grants access. The webhook and the
 * return page both call it, possibly at the same moment, so it reads the truth
 * from Stripe every time and relies on a unique session id to grant only once.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { accessFrom, sprintWindow, type Access, type PurchaseRow } from "@/lib/access";
import { paymentsOn, SPRINT } from "@/lib/plan";
import { serverSupabase } from "@/lib/supabase/server";

export const PRODUCT = "cruxle_sprint";

let client: Stripe | null | undefined;
export function stripeClient(): Stripe | null {
  if (client === undefined) client = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
  return client;
}

/** What Stripe charges for, built from the same numbers the pricing page shows. */
export function checkoutParams(user: { id: string; email?: string }, origin: string): Stripe.Checkout.SessionCreateParams {
  const metadata = { product: PRODUCT, user_id: user.id };
  return {
    mode: "payment",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: SPRINT.currency,
          unit_amount: SPRINT.priceCents,
          product_data: { name: SPRINT.name, description: `${SPRINT.days / 7} weeks of full access. One payment, no renewal.` },
        },
      },
    ],
    client_reference_id: user.id,
    customer_email: user.email,
    metadata,
    payment_intent_data: { metadata },
    allow_promotion_codes: true,
    success_url: `${origin}/welcome?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/pricing`,
  };
}

export type Fulfillment = "granted" | "already" | "unpaid" | "ignored";

export async function fulfillCheckout(stripe: Stripe, admin: SupabaseClient, sessionId: string, now = new Date()): Promise<{ result: Fulfillment; userId: string | null }> {
  const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent.latest_charge"] });
  const userId = session.client_reference_id;
  // The Stripe account may sell other things; only Sprints grant access.
  if (session.metadata?.product !== PRODUCT || !userId) return { result: "ignored", userId: null };
  if (session.payment_status === "unpaid") return { result: "unpaid", userId };

  const { data, error } = await admin.from("purchases").select("stripe_session_id, starts_at, access_until, refunded_at").eq("user_id", userId);
  if (error) throw new Error(`Couldn't read purchases: ${error.message}`);
  const rows = (data ?? []) as (PurchaseRow & { stripe_session_id: string })[];
  if (rows.some((r) => r.stripe_session_id === session.id)) return { result: "already", userId };

  const intent = typeof session.payment_intent === "object" ? session.payment_intent : null;
  const charge = intent && typeof intent.latest_charge === "object" ? intent.latest_charge : null;
  const insert = await admin.from("purchases").insert({
    user_id: userId,
    stripe_session_id: session.id,
    stripe_payment_intent: intent?.id ?? null,
    amount_cents: session.amount_total ?? 0,
    currency: session.currency ?? SPRINT.currency,
    livemode: session.livemode,
    refunded_at: charge?.refunded ? now.toISOString() : null,
    ...sprintWindow(rows, now),
  });
  if (insert.error?.code === "23505") return { result: "already", userId }; // the other caller got there first
  if (insert.error?.code === "23503") return { result: "ignored", userId: null }; // the account was deleted
  if (insert.error) throw new Error(`Couldn't save the purchase: ${insert.error.message}`);
  return { result: "granted", userId };
}

/** A full refund ends access. Partial refunds don't. */
export async function recordRefund(admin: SupabaseClient, charge: Stripe.Charge, now = new Date()): Promise<void> {
  if (!charge.refunded) return;
  const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!intent) return;
  const { error } = await admin.from("purchases").update({ refunded_at: now.toISOString() }).eq("stripe_payment_intent", intent).is("refunded_at", null);
  if (error) throw new Error(`Couldn't record the refund: ${error.message}`);
}

/** Null means "couldn't tell" (not signed in, or the database didn't answer). */
export async function currentAccess(): Promise<Access | null> {
  const supabase = await serverSupabase();
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return null;
  const { data, error } = await supabase.from("purchases").select("starts_at, access_until, refunded_at").eq("user_id", userId);
  return error ? null : accessFrom(data as PurchaseRow[]);
}

/** The AI coach costs money per request, so with payments on it's checked here and not only on the page. */
export async function coachIncluded(): Promise<boolean> {
  if (!paymentsOn) return true;
  return (await currentAccess())?.active ?? false;
}
