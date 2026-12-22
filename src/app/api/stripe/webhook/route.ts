import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { adminSupabase } from "@/lib/supabase/server";
import { fulfillCheckout, recordRefund, stripeClient } from "@/server/billing";

/**
 * Stripe tells us about payments and refunds here. The signature is checked against
 * the raw body before anything is read. An error answers 500 so Stripe tries again.
 */
export async function POST(request: Request) {
  const stripe = stripeClient();
  const admin = adminSupabase();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !admin || !secret) return NextResponse.json({ error: "Not configured." }, { status: 503 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), request.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return NextResponse.json({ error: "Bad signature." }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
      await fulfillCheckout(stripe, admin, event.data.object.id);
    } else if (event.type === "charge.refunded") {
      await recordRefund(admin, event.data.object);
    }
  } catch (e) {
    console.error(`[billing] ${event.type} ${event.id} failed:`, (e as Error).message);
    return NextResponse.json({ error: "Try again." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
