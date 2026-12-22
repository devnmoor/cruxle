/**
 * The Sprint: what it costs, how long it lasts, and what stays free.
 * This is the only place these numbers live: the pricing page, the paywall and
 * the Stripe checkout all read them, so the price shown is the price charged.
 */
import { supabaseConfigured } from "./supabase/config";

export const SPRINT = {
  name: "Cruxle Sprint",
  priceCents: 3900,
  currency: "usd",
  days: 42,
  refundDays: 7,
};

/** Full or busy-day sessions a free learner can finish per week (Monday to Sunday). */
export const FREE_SESSIONS_PER_WEEK = 3;

export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL ?? "";

/**
 * Payments are off unless switched on explicitly, and they need accounts (a purchase
 * belongs to an account) and a support address (refunds go through it). While they're
 * off, nothing is limited and nothing is for sale.
 */
export const paymentsOn = process.env.NEXT_PUBLIC_PAYMENTS === "on" && supabaseConfigured && SUPPORT_EMAIL.includes("@");

export function priceLabel(cents = SPRINT.priceCents): string {
  return cents % 100 === 0 ? `$${cents / 100}` : `$${(cents / 100).toFixed(2)}`;
}
