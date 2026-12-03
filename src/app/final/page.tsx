"use client";
import Link from "next/link";
import { AssessmentRunner, type AssessmentOutcome } from "@/components/AssessmentRunner";
import { AppHeader } from "@/components/ui";
import { bank } from "@/lib/bank";
import { effectiveBaseline, guaranteeStatus, GUARANTEE } from "@/lib/engine/guarantee";
import { dateKey } from "@/lib/engine/rng";
import { assessmentResult } from "@/lib/engine/scoring";
import { updateLearner, useHydrated, useLearner } from "@/lib/store";

export default function FinalPage() {
  const hydrated = useHydrated();
  const learner = useLearner();
  if (!hydrated) return <AppHeader />;
  const today = dateKey();
  const g = guaranteeStatus(learner, today);
  const formId = learner.program.formOrder[1];
  const form = bank.forms[formId];
  const eb = effectiveBaseline(learner);

  function complete(o: AssessmentOutcome) {
    const result = assessmentResult(formId, today, o.problems, o.spot);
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
            {g.outcome === "refund_eligible" && (
              <p className="text-lg">You did the work and didn't beat your baseline, so the guarantee applies: you can choose a full refund or another 6 weeks free.</p>
            )}
            {g.outcome === "forfeited" && <p className="text-lg">Some program days were missed without a repair, so this result isn't covered by the guarantee.</p>}
            <Link href="/progress" className="btn btn-primary">
              See your progress
            </Link>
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
        ) : (
          <AssessmentRunner
            title="Week 6 final test"
            minutes={form.minutes}
            spotIds={form.spot}
            problemIds={form.problems}
            onComplete={complete}
            intro={<p>Same format as your baseline, with a different set of brand-new problems at matched difficulty.</p>}
          />
        )}
      </main>
    </>
  );
}
