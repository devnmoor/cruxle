/**
 * Keeps Supabase sign-in sessions fresh (Next 16 calls this file "proxy", formerly
 * middleware). Nothing here is required: every page works signed out, and when
 * accounts aren't configured this does nothing.
 */
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!supabaseConfigured) return response;

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([key, value]) => response.headers.set(key, value));
      },
    },
  });
  // Refreshes an expiring session. Don't add code between creating the client and this call.
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  // Pages and API routes only: not build assets, the Python runtime, or images.
  matcher: ["/((?!_next/static|_next/image|pyodide/|runner/|icons/|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|wasm|whl|zip|mjs|js|json|py)$).*)"],
};
