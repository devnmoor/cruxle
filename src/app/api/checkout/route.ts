import { NextResponse } from "next/server";
import { daysLeft } from "@/lib/access";
import { rateLimited } from "@/lib/coach/server";
import { paymentsOn } from "@/lib/plan";
import { adminSupabase, serverSupabase } from "@/lib/supabase/server";
import { checkoutParams, currentAccess, stripeClient } from "@/server/billing";

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Starts a Stripe checkout for the signed-in learner and returns the page to send them to. */
export async function POST(request: Request) {
  const stripe = stripeClient();
  const supabase = await serverSupabase();
  // Never take a payment this server couldn't turn into what the pricing page promises.
  const ready = paymentsOn && adminSupabase() && process.env.STRIPE_WEBHOOK_SECRET && process.env.ANTHROPIC_API_KEY && process.env.CRUXLE_SIGNING_SECRET;
  if (!ready || !stripe || !supabase) return json({ error: "Payments aren't open yet." }, 503);

  const { data } = await supabase.auth.getUser();
  if (!data.user) return json({ error: "Log in first, so your Sprint is saved to your account." }, 401);
  if (rateLimited(`checkout:${data.user.id}`, 10)) return json({ error: "Too many tries. Wait a minute and try again." }, 429);

  const access = await currentAccess();
  if (!access) return json({ error: "Couldn't check your account right now. Try again in a minute." }, 503);
  const left = daysLeft(access.until);
  if (access.active && left > 7) return json({ error: `You already have a Sprint with ${left} days left. You can add another in its last week.` }, 409);

  try {
    const session = await stripe.checkout.sessions.create(checkoutParams(data.user, new URL(request.url).origin));
    return json({ url: session.url });
  } catch (e) {
    console.error("[billing] checkout failed:", (e as Error).message);
    return json({ error: "Couldn't open the payment page. You haven't been charged. Try again in a minute." }, 502);
  }
}
