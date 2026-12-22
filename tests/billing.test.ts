import type { SupabaseClient } from "@supabase/supabase-js";
import Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SPRINT } from "@/lib/plan";
import { checkoutParams, fulfillCheckout, PRODUCT, recordRefund } from "@/server/billing";

type Row = Record<string, unknown>;

/** Just enough of the Supabase client for the purchases table, with its unique constraint. */
function fakeAdmin(rows: Row[], opts: { hideExisting?: boolean; insertError?: { code: string; message: string } } = {}) {
  return {
    from: () => ({
      select: () => ({ eq: async (k: string, v: unknown) => ({ data: opts.hideExisting ? [] : rows.filter((r) => r[k] === v), error: null }) }),
      insert: async (r: Row) => {
        if (opts.insertError) return { error: opts.insertError };
        if (rows.some((x) => x.stripe_session_id === r.stripe_session_id)) return { error: { code: "23505", message: "duplicate" } };
        rows.push(r);
        return { error: null };
      },
      update: (patch: Row) => ({
        eq: (k: string, v: unknown) => ({
          is: async (k2: string) => {
            rows.filter((r) => r[k] === v && r[k2] === null).forEach((r) => Object.assign(r, patch));
            return { error: null };
          },
        }),
      }),
    }),
  } as unknown as SupabaseClient;
}

const paid = (over: Row = {}): Row => ({
  id: "cs_test_1",
  client_reference_id: "user-1",
  metadata: { product: PRODUCT },
  payment_status: "paid",
  amount_total: 3900,
  currency: "usd",
  livemode: false,
  payment_intent: { id: "pi_1", latest_charge: { refunded: false } },
  ...over,
});
const fakeStripe = (session: Row) => ({ checkout: { sessions: { retrieve: async () => session } } }) as unknown as Stripe;

describe("fulfillCheckout", () => {
  let rows: Row[];
  beforeEach(() => {
    rows = [];
  });

  it("grants one Sprint however many times it's called", async () => {
    const admin = fakeAdmin(rows);
    expect(await fulfillCheckout(fakeStripe(paid()), admin, "cs_test_1")).toEqual({ result: "granted", userId: "user-1" });
    expect((await fulfillCheckout(fakeStripe(paid()), admin, "cs_test_1")).result).toBe("already");
    expect(rows).toHaveLength(1);
    expect(Date.parse(rows[0].access_until as string) - Date.parse(rows[0].starts_at as string)).toBe(SPRINT.days * 86_400_000);
  });
  it("grants once when the webhook and return page race", async () => {
    rows.push({ stripe_session_id: "cs_test_1", user_id: "user-1" });
    expect((await fulfillCheckout(fakeStripe(paid()), fakeAdmin(rows, { hideExisting: true }), "cs_test_1")).result).toBe("already");
    expect(rows).toHaveLength(1);
  });
  it("waits for payments that haven't cleared", async () => {
    expect((await fulfillCheckout(fakeStripe(paid({ payment_status: "unpaid" })), fakeAdmin(rows), "cs_test_1")).result).toBe("unpaid");
    expect(rows).toHaveLength(0);
  });
  it("accepts a 100% off code, which has no payment to look up", async () => {
    await fulfillCheckout(fakeStripe(paid({ payment_status: "no_payment_required", payment_intent: null, amount_total: 0 })), fakeAdmin(rows), "cs_test_1");
    expect(rows[0]).toMatchObject({ amount_cents: 0, stripe_payment_intent: null });
  });
  it("ignores other products sold from the same Stripe account", async () => {
    expect(await fulfillCheckout(fakeStripe(paid({ metadata: {} })), fakeAdmin(rows), "cs_test_1")).toEqual({ result: "ignored", userId: null });
    expect(rows).toHaveLength(0);
  });
  it("throws when the database fails, so Stripe retries", async () => {
    await expect(fulfillCheckout(fakeStripe(paid()), fakeAdmin(rows, { insertError: { code: "08006", message: "down" } }), "cs_test_1")).rejects.toThrow("down");
  });
  it("doesn't open access when the refund got here first", async () => {
    await fulfillCheckout(fakeStripe(paid({ payment_intent: { id: "pi_1", latest_charge: { refunded: true } } })), fakeAdmin(rows), "cs_test_1");
    expect(rows[0].refunded_at).not.toBeNull();
  });
  it("ends access on a full refund only", async () => {
    const admin = fakeAdmin(rows);
    await fulfillCheckout(fakeStripe(paid()), admin, "cs_test_1");
    await recordRefund(admin, { refunded: false, payment_intent: "pi_1" } as Stripe.Charge);
    expect(rows[0].refunded_at).toBeNull();
    await recordRefund(admin, { refunded: true, payment_intent: "pi_1" } as Stripe.Charge);
    expect(rows[0].refunded_at).not.toBeNull();
  });
});

describe("checkout", () => {
  it("charges the advertised price once, to this account", () => {
    const p = checkoutParams({ id: "user-1", email: "a@b.co" }, "https://cruxle.test");
    expect(p.mode).toBe("payment");
    expect(p.line_items?.[0].price_data?.unit_amount).toBe(SPRINT.priceCents);
    expect(p.client_reference_id).toBe("user-1");
    expect(p.success_url).toBe("https://cruxle.test/welcome?session_id={CHECKOUT_SESSION_ID}");
  });
});

describe("webhook", () => {
  it("rejects a forged event and accepts a signed one", async () => {
    vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_x");
    vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_test");
    vi.stubEnv("SUPABASE_SECRET_KEY", "x");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:9");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "x");
    vi.resetModules();
    const { POST } = await import("@/app/api/stripe/webhook/route");
    const payload = JSON.stringify({ id: "evt_1", object: "event", type: "customer.created", data: { object: {} } });
    const send = (signature: string, body = payload) => POST(new Request("http://x/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": signature } }));
    const good = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload, secret: "whsec_test" });
    expect((await send("t=1,v1=bad")).status).toBe(400);
    expect((await send(good, payload.replace("evt_1", "evt_2"))).status).toBe(400);
    expect((await send(good)).status).toBe(200);
    vi.unstubAllEnvs();
  });
});
