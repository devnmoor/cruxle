import { NextResponse } from "next/server";
import { adminSupabase, serverSupabase } from "@/lib/supabase/server";

/**
 * Deletes the signed-in learner's account. Their synced progress and test
 * results go with it (the tables cascade on the user). Needs the server's
 * secret key; the browser can only ask, for its own account.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { confirm?: string } | null;
  if (body?.confirm !== "DELETE") return NextResponse.json({ error: "Type DELETE to confirm." }, { status: 400 });
  const supabase = await serverSupabase();
  const admin = adminSupabase();
  if (!supabase || !admin) return NextResponse.json({ error: "Deleting accounts isn't set up on this server yet. Email us and we'll delete it by hand." }, { status: 503 });
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return NextResponse.json({ error: "You're not logged in." }, { status: 401 });
  const del = await admin.auth.admin.deleteUser(data.user.id);
  if (del.error) return NextResponse.json({ error: "Couldn't delete the account right now. Try again in a minute." }, { status: 500 });
  await supabase.auth.signOut().catch(() => undefined);
  return NextResponse.json({ ok: true });
}
