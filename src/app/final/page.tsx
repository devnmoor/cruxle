"use client";
import Link from "next/link";
import { ServerTest } from "@/components/ServerTest";
import { AppHeader } from "@/components/ui";
import { effectiveBaseline, guaranteeStatus, GUARANTEE } from "@/lib/engine/guarantee";
import { dateKey } from "@/lib/engine/rng";
import type { AssessmentResult } from "@/lib/engine/state";
import { updateLearner, useHydrated, useLearner } from "@/lib/store";
import { useAccess } from "@/lib/useAccess";

export default function FinalPage() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const access = useAccess();
  if (!hydrated || access.loading) return <AppHeader />;
  const today = dateKey();
  const g = guaranteeStatus(learner, today);
  const formId = learner.program.formOrder[1];
  const eb = effectiveBaseline(learner);

  function complete(result: AssessmentResult) {
    updateLearner((s) => ({ ...s, program: { ...s.program, final: result } }));
  }

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-8">
        {learner.program.final ? (
          <section className="mx-auto max-w-2xl space-y-4">
            <h1 className="text-3xl font-extrabold tracking-tight">
              Final: {learner.program.final.score}, baseline: {eb?.score ?? "none"}
            </h1>
            {g.outcome === "improved" && <p className="text-lg">You beat your baseline on problems you'd never seen. That's the skill interviews test.</p>}
            {g.outcome !== "improved" && <p className="text-lg">You didn't beat your baseline this time. One test is a small sample, and your report shows what to work on next.</p>}
            <div className="flex flex-wrap gap-3">
              <Link href="/report" className="btn btn-primary">
                See your Mistake Report
              </Link>
              <Link href="/progress" className="btn btn-quiet">
                See your progress
              </Link>
            </div>
          </section>
        ) : !g.finalUnlocked ? (
          <section className="mx-auto max-w-2xl space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight">The final test unlocks after week 6</h1>
            <p className="text-lg text-ink-2">
              {g.enrolled
                ? `You're on day ${g.day} of ${GUARANTEE.programDays}. Keep practicing ${GUARANTEE.minutesPerDay} active minutes a day.`
                : "Take the baseline first; the 6 weeks start that day."}
            </p>
            <Link href="/today" className="btn btn-primary">
              Back to today
            </Link>
          </section>
        ) : !access.purchased ? (
          <section className="mx-auto max-w-2xl space-y-3">
            <h1 className="text-3xl font-extrabold tracking-tight">The final test is part of the Sprint</h1>
            <p className="text-lg text-ink-2">It's a new set of unseen problems, matched to your baseline, so you can see what changed.</p>
            <Link href="/pricing" className="btn btn-primary">
              See the Sprint
            </Link>
          </section>
        ) : (
          <ServerTest
            form={formId}
            title="Week 6 final test"
            onGraded={complete}
            intro={<p>Same format as your baseline, with a different set of brand-new problems at matched difficulty.</p>}
          />
        )}
      </main>
    </>
  );
}
