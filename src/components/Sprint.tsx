"use client";
/** Everything that sells or gates the Sprint. Renders nothing while payments are off. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { freeSessionsLeft } from "@/lib/access";
import { FREE_SESSIONS_PER_WEEK, paymentsOn, priceLabel, SPRINT } from "@/lib/plan";
import { useLearner } from "@/lib/store";
import { useAccount } from "@/lib/sync";
import { useAccess } from "@/lib/useAccess";

export function BuySprint({ className = "" }: { className?: string }) {
  const account = useAccount();
  const access = useAccess();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!paymentsOn) return null;

  async function buy() {
    if (!account.email) {
      router.push("/signup?next=/pricing");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/checkout", { method: "POST" });
      const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (body.url) {
        window.location.assign(body.url);
        return;
      }
      setError(body.error ?? "Couldn't open the payment page. Try again in a minute.");
    } catch {
      setError("You seem to be offline. Try again when you're connected.");
    }
    setBusy(false);
  }

  return (
    <div className={className}>
      <button type="button" className="btn btn-primary" onClick={buy} disabled={busy || access.loading}>
        {busy ? "Opening checkout..." : access.active ? "Add another Sprint" : `Start the Sprint for ${priceLabel()}`}
      </button>
      {error && (
        <p className="mt-2 text-wrong" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shown in place of a new session once the free ones are used. */
export function SessionLimit() {
  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-extrabold tracking-tight">You've done your {FREE_SESSIONS_PER_WEEK} free sessions this week</h1>
      <p className="text-lg text-ink-2">
        They reset on Monday. Until then the Daily Crux and your mistake log stay open. The Sprint removes the limit for {SPRINT.days / 7} weeks and has the coach read your code to explain each miss.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/pricing" className="btn btn-primary">
          See the Sprint
        </Link>
        <Link href="/mistakes" className="btn btn-quiet">
          Review your mistakes
        </Link>
      </div>
    </section>
  );
}

/** One line on Today: free sessions left. */
export function FreeSessionsNote() {
  const learner = useLearner();
  const access = useAccess();
  if (!paymentsOn || access.loading || access.active) return null;
  const left = freeSessionsLeft(learner);
  return (
    <p className="mt-4 text-sm text-ink-2">
      {left} of {FREE_SESSIONS_PER_WEEK} free sessions left this week.{" "}
      <Link href="/pricing" className="font-semibold text-cobalt underline-offset-4 hover:underline">
        Get unlimited sessions
      </Link>
    </p>
  );
}

/** After a missed coding problem: what the Sprint would have added, right where it matters. */
export function DiagnosisUpsell() {
  const access = useAccess();
  if (!paymentsOn || access.loading || access.active) return null;
  return (
    <p className="text-[0.95rem] text-ink-2">
      This label comes from your test results. In the Sprint, the coach also reads your code and points to where it went wrong.{" "}
      <Link href="/pricing" className="font-semibold text-cobalt underline-offset-4 hover:underline">
        See the Sprint
      </Link>
    </p>
  );
}
