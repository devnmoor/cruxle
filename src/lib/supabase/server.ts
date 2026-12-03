import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "./config";

/** A per-request client acting as the signed-in user (row-level security applies). */
export async function serverSupabase(): Promise<SupabaseClient | null> {
  if (!supabaseConfigured) return null;
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component; the proxy refreshes sessions, so this is safe to ignore.
        }
      },
    },
  });
}

/**
 * Server-only client that bypasses row-level security. Used for one thing: saving
 * test results after the server has verified their signed receipt, so no browser
 * can write a score it didn't earn.
 */
export function adminSupabase(): SupabaseClient | null {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseConfigured || !secret) return null;
  return createAdminClient(SUPABASE_URL, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
