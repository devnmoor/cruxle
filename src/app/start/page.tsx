"use client";
import Link from "next/link";
import { useState } from "react";
import type { AssessmentRaw } from "@/components/AssessmentRunner";
import { ServerTest } from "@/components/ServerTest";
import { AppHeader } from "@/components/ui";
import { GUARANTEE } from "@/lib/engine/guarantee";
import { dateKey } from "@/lib/engine/rng";
import { paymentsOn } from "@/lib/plan";
import type { AssessmentResult, Goal } from "@/lib/engine/state";
import { updateLearner, useHydrated, useLearner } from "@/lib/store";

const GOALS: { id: Goal; label: string }[] = [
  { id: "internship", label: "An internship" },
  { id: "new_grad", label: "A new-grad job" },
  { id: "career_switch", label: "Switching into software" },
  { id: "staying_sharp", label: "Staying sharp" },
];

export default function StartPage() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const [step, setStep] = useState<"about" | "test" | "result">("about");
  const [goal, setGoal] = useState<Goal | null>(learner.profile.goal ?? null);
  const [date, setDate] = useState(learner.profile.interviewDate ?? "");

  if (!hydrated) return <AppHeader />;

  if (learner.program.baseline && step !== "result") {
    return (
      <>
        <AppHeader />
        <main className="mx-auto max-w-2xl px-5 py-10">
          <h1 className="text-3xl font-extrabold tracking-tight">You've taken your baseline</h1>
          <p className="mt-2 text-ink-2">Your Day 1 score was {learner.program.baseline.score}. Each learner takes the baseline once.</p>
          <Link href="/today" className="btn btn-primary mt-5">
            Go to today
          </Link>
        </main>
      </>
    );
  }

  function complete(result: AssessmentResult, _raw: AssessmentRaw) {
    // Held-out answers stay on the server, so test answers don't feed the skill model;
    // the baseline only sets the starting score and the program start date.
    updateLearner((s) => ({ ...s, program: { ...s.program, baseline: result, startedOn: dateKey() } }));
    setStep("result");
  }

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-8">
        {step === "about" && (
          <section className="mx-auto max-w-2xl space-y-6">
            <h1 className="text-3xl font-extrabold tracking-tight">Two questions, then your baseline</h1>
            <fieldset>
              <legend className="mb-2 text-lg font-bold">What are you preparing for?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {GOALS.map((g) => (
                  <label key={g.id} className={`flex cursor-pointer items-center gap-2 rounded-lg border-[1.5px] px-3 py-2.5 font-semibold ${goal === g.id ? "border-cobalt bg-cobalt-wash" : "border-rule bg-white"}`}>
                    <input type="radio" name="goal" className="sr-only" checked={goal === g.id} onChange={() => setGoal(g.id)} />
                    {g.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor="date" className="mb-1 block text-lg font-bold">
                When is your next interview or online assessment? <span className="font-normal text-ink-2">(optional)</span>
              </label>
              <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-md border border-rule bg-white px-3 py-2" />
            </div>
            <button
              className="btn btn-primary"
              disabled={!goal}
              onClick={() => {
                updateLearner((s) => ({ ...s, profile: { ...s.profile, goal: goal!, interviewDate: date || undefined, onboarded: true } }));
                setStep("test");
              }}
            >
              Continue
            </button>
          </section>
        )}

        {step === "test" && (
          <ServerTest
            form={learner.program.formOrder[0]}
            title="Day 1 baseline"
            onGraded={complete}
            intro={
              <>
                <p>This is your starting score. It's meant to be hard, and a low score is fine: it's only where you start.</p>
                <p>
                  Do your honest best. If your first week of practice turns out to be far above this score, the higher level becomes your baseline, so there's nothing to gain by holding back.
                </p>
              </>
            }
          />
        )}

        {step === "result" && learner.program.baseline && (
          <section className="mx-auto max-w-2xl space-y-5">
            <h1 className="text-3xl font-extrabold tracking-tight">Your baseline: {learner.program.baseline.score} / 100</h1>
            <ul className="list-disc space-y-1 pl-5 text-[1.05rem]">
              <li>
                Coding: solved {learner.program.baseline.solved} of {learner.program.baseline.problems.length} brand-new problems.
              </li>
              <li>
                Planning: picked an approach that works for {learner.program.baseline.itemsToolCorrect} of {learner.program.baseline.itemsTotal} problems, and read the
                running-time budget right for {learner.program.baseline.itemsBudgetCorrect}.
              </li>
            </ul>
            <p className="text-ink-2">
              Practice {GUARANTEE.minutesPerDay} minutes a day for 6 weeks, then take the final test on a different set of brand-new problems. The difference between the two scores is what you gained.{paymentsOn && " The final is part of the Sprint."}
            </p>
            <Link href="/session" className="btn btn-primary">
              Start your first session
            </Link>
          </section>
        )}
      </main>
    </>
  );
}
