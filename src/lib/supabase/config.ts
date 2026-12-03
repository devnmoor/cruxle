/**
 * Accounts are optional. Without these variables Cruxle runs exactly as before:
 * progress lives in the browser and nothing is sent anywhere.
 * (NEXT_PUBLIC_SUPABASE_ANON_KEY is accepted for projects that still use the legacy key name.)
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const supabaseConfigured = SUPABASE_URL.length > 0 && SUPABASE_KEY.length > 0;
