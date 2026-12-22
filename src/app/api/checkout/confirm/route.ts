import { NextResponse } from "next/server";
import { adminSupabase, serverSupabase } from "@/lib/supabase/server";
import { fulfillCheckout, stripeClient } from "@/server/billing";

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Called from the return page, so access opens right away even if the webhook is slow. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { sessionId?: unknown };
  const stripe = stripeClient();
  const supabase = await serverSupabase();
  const admin = adminSupabase();
  if (!stripe || !supabase || !admin) return json({ error: "Payments aren't set up on this server." }, 503);
  if (typeof body.sessionId !== "string" || !/^cs_[A-Za-z0-9_]{1,200}$/.test(body.sessionId)) return json({ error: "That payment link isn't valid." }, 400);
  const { data } = await supabase.auth.getUser();
  if (!data.user) return json({ error: "Log in to the account you paid with." }, 401);
  try {
    const { result, userId } = await fulfillCheckout(stripe, admin, body.sessionId);
    if (userId !== data.user.id) return json({ error: "That payment belongs to a different account." }, 403);
    return json({ status: result === "unpaid" ? "processing" : "ready" });
  } catch (e) {
    console.error("[billing] confirm failed:", (e as Error).message);
    return json({ error: "Your payment is safe, but we couldn't open your Sprint yet." }, 502);
  }
}
