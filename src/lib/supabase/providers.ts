"use client";
/** Which outside sign-in methods are switched on in Supabase, so the pages never offer a button that fails. */
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

export type Provider = "google" | "github";
const SUPPORTED: Provider[] = ["google", "github"];

export function providersFrom(settings: { external?: Record<string, boolean> } | null): Provider[] {
  return SUPPORTED.filter((p) => settings?.external?.[p] === true);
}

let cached: Promise<Provider[]> | null = null;
export function enabledProviders(): Promise<Provider[]> {
  cached ??= fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY! } })
    .then(async (r) => (r.ok ? providersFrom(await r.json()) : []))
    .catch(() => {
      cached = null; // offline: ask again next time
      return [];
    });
  return cached;
}
