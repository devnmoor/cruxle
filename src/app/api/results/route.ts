import { NextResponse } from "next/server";
import { verifyReceipt } from "@/server/assessment";
import { adminSupabase, serverSupabase } from "@/lib/supabase/server";

const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/**
 * Stores a baseline or final score for the signed-in learner, only after checking
 * the server's signature on its receipt. Browsers can't write this table directly
 * (row-level security has no insert policy), so every stored score was earned in a
 * server-graded test. Idempotent: the first baseline and first final are kept.
 */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const kind = body.kind === "final" ? "final" : body.kind === "baseline" ? "baseline" : null;
  if (!kind) return json({ error: "Unknown result kind." }, 400);

  const supabase = await serverSupabase();
  const admin = adminSupabase();
  if (!supabase || !admin) return json({ error: "Result storage isn't configured." }, 501);

  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return json({ error: "Sign in to save results to your account." }, 401);

  const r = verifyReceipt(body.receipt);
  if (!r) return json({ error: "That receipt isn't valid." }, 400);

  if (kind === "final") {
    // The final must follow this account's baseline, on the other form.
    const { data: base } = await admin.from("assessment_results").select("form, graded_at").eq("user_id", userId).eq("kind", "baseline").maybeSingle();
    if (!base) return json({ error: "Save the baseline before the final." }, 409);
    if (base.form === r.f || new Date(base.graded_at).getTime() >= r.graded) return json({ error: "That final doesn't match this account's baseline." }, 409);
  }

  const { error } = await admin.from("assessment_results").upsert(
    {
      user_id: userId,
      kind,
      form: r.f,
      score: r.score,
      solved: r.solved,
      test_date: r.date,
      started_at: new Date(r.started).toISOString(),
      graded_at: new Date(r.graded).toISOString(),
      receipt: body.receipt,
    },
    { onConflict: "user_id,kind", ignoreDuplicates: true },
  );
  if (error) {
    // 23505: this receipt is already saved, possibly to another account.
    return error.code === "23505" ? json({ error: "That result is already saved to an account." }, 409) : json({ error: "Couldn't save the result." }, 500);
  }
  return json({ ok: true });
}
