"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { SPRINT, SUPPORT_EMAIL } from "@/lib/plan";
import { useLearner } from "@/lib/store";
import { useAccount } from "@/lib/sync";
import { refreshAccess } from "@/lib/useAccess";

type State = { kind: "checking" } | { kind: "ready" } | { kind: "processing" } | { kind: "error"; message: string };

export function WelcomeClient() {
  const sessionId = useSearchParams().get("session_id");
  const account = useAccount();
  const learner = useLearner();
  const email = account.email;
  const [state, setState] = useState<State>({ kind: "checking" });

  const confirm = useCallback(async () => {
    if (!email) return;
    setState({ kind: "checking" });
    try {
      const res = await fetch("/api/checkout/confirm", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sessionId }) });
      const body = (await res.json().catch(() => ({}))) as { status?: "ready" | "processing"; error?: string };
      if (body.status === "ready") await refreshAccess(email);
      setState(body.status ? { kind: body.status } : { kind: "error", message: body.error ?? "We couldn't confirm your payment yet." });
    } catch {
      setState({ kind: "error", message: "We couldn't reach the server to confirm your payment." });
    }
  }, [email, sessionId]);

  useEffect(() => {
    void confirm();
  }, [confirm]);

  if (!sessionId || account.status === "off") {
    return (
      <Link href="/today" className="btn btn-primary">
        Go to today
      </Link>
    );
  }
  if (account.status === "signed-out") {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Log in to open your Sprint</h1>
        <p className="text-ink-2">Use the account you paid with.</p>
        <Link href={`/login?next=${encodeURIComponent(`/welcome?session_id=${sessionId}`)}`} className="btn btn-primary">
          Log in
        </Link>
      </section>
    );
  }
  if (state.kind === "checking") return <p className="text-ink-2">Confirming your payment...</p>;
  if (state.kind === "ready") {
    const baselineDone = !!learner.program.baseline;
    return (
      <section className="space-y-4">
        <h1 className="text-4xl font-extrabold tracking-tight">Your Sprint is on</h1>
        <p className="text-lg text-ink-2">
          {baselineDone
            ? `You have ${SPRINT.days / 7} weeks of unlimited sessions. Your baseline is already in, so go straight to practice.`
            : `You have ${SPRINT.days / 7} weeks of unlimited sessions. Start with the 30-minute baseline today: it's the score you'll compare your final against.`}
        </p>
        <Link href={baselineDone ? "/session" : "/start"} className="btn btn-primary">
          {baselineDone ? "Start a session" : "Take the baseline"}
        </Link>
      </section>
    );
  }
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-extrabold tracking-tight">{state.kind === "processing" ? "Your payment is still processing" : "We couldn't open your Sprint yet"}</h1>
      <p className="text-ink-2">
        {state.kind === "processing" ? "Some banks take a few days. Your Sprint opens on its own when the payment clears." : state.message}
        {SUPPORT_EMAIL && ` If something looks wrong, email ${SUPPORT_EMAIL}.`}
      </p>
      <button type="button" className="btn btn-primary" onClick={() => void confirm()}>
        Check again
      </button>
    </section>
  );
}
