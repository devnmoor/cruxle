import { NextResponse } from "next/server";
import { safeNext } from "@/lib/auth";
import { serverSupabase } from "@/lib/supabase/server";

/** Where Google, GitHub, email confirmation and password-reset links come back to: trade the code for a session. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  // Only same-site paths, never a full URL from the query string.
  const next = safeNext(url.searchParams.get("next"));
  const supabase = await serverSupabase();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  const reason = url.searchParams.get("error_description") ?? "That link couldn't log you in here. If you were confirming your email, it's probably confirmed now: log in with your password. Links also stop working once they're used or expire.";
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(reason)}`, url.origin));
}
