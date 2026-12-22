"use client";
import Link from "next/link";
import { useMemo } from "react";
import { FindingCard } from "@/components/ReportView";
import { patternById, problemById } from "@/lib/bank";
import { MIN_ANSWERS, mistakeReport } from "@/lib/engine/report";
import { useHydrated, useLearner } from "@/lib/store";
import { useAccess } from "@/lib/useAccess";

const pct = (x: number) => `${Math.round(x * 100)}%`;

export function ReportClient() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const access = useAccess();
  const r = useMemo(() => mistakeReport(learner), [learner]);
  if (!hydrated || access.loading) return <p className="text-ink-2">Reading your week...</p>;

  const shown = access.active ? r.findings : r.findings.slice(0, 1);
  const hidden = r.findings.length - shown.length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Your Mistake Report</h1>
        <p className="mt-2 max-w-[62ch] text-ink-2">Why you missed what you missed in the last 7 days, most important first.</p>
      </div>

      {!r.ready ? (
        <section className="sheet-plain space-y-3 px-6 py-6">
          <h2 className="text-xl font-bold">Not enough answers yet</h2>
          <p className="max-w-[60ch] text-ink-2">
            You've answered {r.answered} question{r.answered === 1 ? "" : "s"} this week. After {MIN_ANSWERS}, there's enough to tell a habit from a one-off.
          </p>
          <Link href="/session" className="btn btn-primary">
            Start a session
          </Link>
        </section>
      ) : (
        <>
          <p className="text-lg">
            You missed <strong>{r.missed}</strong> of {r.answered} answers this week ({pct(r.missed / r.answered)}).
            {r.trend && access.active && ` The week before, it was ${pct(r.trend.before)}.`}
          </p>
          {r.findings.length === 0 ? (
            <p className="rounded-lg bg-right-wash px-5 py-4">No pattern stands out in this week's misses. Keep going; harder problems are on the way.</p>
          ) : (
            <ol className="space-y-3">
              {shown.map((f, i) => (
                <FindingCard key={f.id} f={f} n={i + 1} />
              ))}
            </ol>
          )}
          {hidden > 0 && (
            <section className="rounded-lg bg-cobalt-wash px-5 py-5">
              <h2 className="text-lg font-bold">
                {hidden} more finding{hidden === 1 ? "" : "s"} this week
              </h2>
              <p className="mt-1 max-w-[60ch] text-ink-2">The Sprint shows the full report every week, with the questions to redo and how you compare with the week before.</p>
              <Link href="/pricing" className="btn btn-primary mt-3">
                See the Sprint
              </Link>
            </section>
          )}
          {access.active && r.redo.length > 0 && (
            <section>
              <h2 className="text-2xl font-extrabold tracking-tight">Redo these first</h2>
              <ul className="mt-3 space-y-2">
                {r.redo.map((e) => (
                  <li key={e.key}>
                    <Link href={`/explain?q=${encodeURIComponent(e.key)}`} className="sheet-plain block px-5 py-3 hover:border-ink-2">
                      <span className="block font-bold">{problemById[e.problemId].title}</span>
                      <span className="text-sm text-ink-2">
                        {patternById[e.pattern].name}, {e.label.toLowerCase()}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <Link href="/mistakes" className="inline-block font-semibold text-cobalt underline-offset-4 hover:underline">
        See every mistake in your log
      </Link>
    </div>
  );
}
