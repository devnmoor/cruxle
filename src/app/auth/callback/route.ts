import { NextResponse } from "next/server";
import { serverSupabase } from "@/lib/supabase/server";

/** Where Google, GitHub and email sign-in links come back to: trade the code for a session. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/today";
  // Only same-site paths, never a full URL from the query string.
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/today";
  const supabase = await serverSupabase();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  const reason = url.searchParams.get("error_description") ?? "The sign-in link didn't work. It may have expired or already been used.";
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(reason)}`, url.origin));
}
