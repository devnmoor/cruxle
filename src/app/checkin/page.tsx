"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AssessmentRunner, type AssessmentRaw } from "@/components/AssessmentRunner";
import { AppHeader } from "@/components/ui";
import { familyMembers, practiceProblems, problemById, type PatternId } from "@/lib/bank";
import { maybeAdjustBaseline } from "@/lib/engine/guarantee";
import { pSolve } from "@/lib/engine/planner";
import { dateKey, seededShuffle } from "@/lib/engine/rng";
import { unseenProblemScore } from "@/lib/engine/scoring";
import { applyAttempt, applyStepAnswer, newId, stepAnswerFrom, type LearnerState } from "@/lib/engine/state";
import { getLearner, updateLearner, useHydrated, useLearner } from "@/lib/store";

const ITEMS = 4;
const ITEM_STEPS = new Set(["budget", "tool"]);

/**
 * Weekly check-in: 4 problems to plan (budget and tool, no code) and 1 to code,
 * all new to the learner: never coded, and never walked as a thinking path.
 */
function pickCheckin(s: LearnerState, day: string): { items: string[]; problems: string[] } {
  const tried = new Set(s.attempts.map((a) => a.problemId));
  const untouched = practiceProblems.filter((p) => familyMembers(p.family).every((m) => !tried.has(m.id)));
  const candidates = untouched.length ? untouched : practiceProblems.filter((p) => !tried.has(p.id));
  const coding = [...candidates].sort((a, b) => Math.abs(pSolve(s, a) - 0.6) - Math.abs(pSolve(s, b) - 0.6))[0];

  const walked = new Set(s.pathLog.map((a) => a.problemId));
  const fresh = practiceProblems.filter((p) => !walked.has(p.id) && !tried.has(p.id) && p.id !== coding?.id);
  const pool = fresh.length >= ITEMS ? fresh : practiceProblems.filter((p) => p.id !== coding?.id);
  const items: string[] = [];
  const used = new Set<PatternId>();
  for (const p of seededShuffle(pool, `checkin-${day}`)) {
    if (used.has(p.pattern)) continue;
    items.push(p.id);
    used.add(p.pattern);
    if (items.length === ITEMS) break;
  }
  return { items, problems: coding ? [coding.id] : [] };
}

const itemSteps = (id: string) => problemById[id].path!.steps.filter((st) => ITEM_STEPS.has(st.kind));

export default function CheckinPage() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const [result, setResult] = useState<{ score: number; adjusted: boolean } | null>(null);
  const plan = useMemo(() => (hydrated ? pickCheckin(getLearner(), dateKey()) : null), [hydrated]);

  if (!plan) return <AppHeader />;

  function complete(raw: AssessmentRaw) {
    const today = dateKey();
    const o = {
      items: plan!.items.map((id) => {
        const picks = raw.items.find((x) => x.id === id)?.picks ?? [];
        const steps = itemSteps(id);
        const right = (k: number) => typeof picks[k] === "number" && !!steps[k].options[picks[k]]?.ok;
        return { id, picks, budgetCorrect: right(0), toolCorrect: right(1) };
      }),
      problems: plan!.problems.map((id) => {
        const w = raw.workspaces.find((x) => x.id === id)?.result;
        return { id, solved: !!w?.solved, passed: w?.testsPassed ?? 0, total: w?.testsTotal || problemById[id].tests.length };
      }),
      workspaces: raw.workspaces,
    };
    const score = unseenProblemScore(o.problems, o.items);
    const now = new Date();
    let adjusted = false;
    updateLearner((s) => {
      let next = s;
      for (const it of o.items) {
        const p = problemById[it.id];
        itemSteps(it.id).forEach((st, k) => {
          if (typeof it.picks[k] !== "number") return;
          const ok = !!st.options[it.picks[k]]?.ok;
          next = applyStepAnswer(next, stepAnswerFrom(p, { step: st.kind, tries: ok ? 1 : 2, firstPick: it.picks[k], verdict: st.kind === "tool" ? st.options[it.picks[k]]?.verdict : undefined, ms: 0 }, "checkin", true));
        });
      }
      for (const w of o.workspaces) {
        const p = practiceProblems.find((x) => x.id === w.id)!;
        next = applyAttempt(
          next,
          {
            id: newId("chk", now), problemId: p.id, family: p.family, pattern: p.pattern, context: "checkin",
            startedAt: new Date(now.getTime() - w.result.ms).toISOString(), endedAt: now.toISOString(),
            toolVerdict: null, plan: "", hintsUsed: 0, runs: w.result.runs, submissions: w.result.submissions,
            solved: w.result.solved, testsPassed: w.result.testsPassed, testsTotal: w.result.testsTotal,
            mistake: null, mistakeSource: "none", reasons: [], timerOn: true, ms: w.result.ms,
          },
          now,
        );
      }
      const acc = o.items.length ? o.items.filter((x) => x.toolCorrect).length / o.items.length : 0;
      next = { ...next, checkins: [...next.checkins, { date: today, score, approachAccuracy: acc, problemId: plan!.problems[0], solved: o.problems.every((p) => p.solved) }] };
      const before = next.program.adjustedBaseline;
      next = maybeAdjustBaseline(next, score, today);
      adjusted = !before && !!next.program.adjustedBaseline;
      return next;
    });
    setResult({ score, adjusted });
  }

  const previous = [learner.program.baseline?.score, ...learner.checkins.map((c) => c.score)].filter((x) => x !== undefined) as number[];

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-8">
        {!result ? (
          <AssessmentRunner
            title="Weekly check-in"
            content={{
              minutes: 15,
              items: plan.items.map((id) => ({ id, statement: problemById[id].statement, steps: itemSteps(id) })),
              problems: plan.problems.map((id) => problemById[id]),
            }}
            minutesHint={15}
            counts={{ items: plan.items.length, problems: plan.problems.length }}
            onComplete={complete}
            intro={<p>Everything here is new to you. This is how Cruxle tells real improvement apart from feeling busy.</p>}
          />
        ) : (
          <section className="mx-auto max-w-2xl space-y-4">
            <h1 className="text-3xl font-extrabold tracking-tight">Check-in score: {result.score}</h1>
            {previous.length > 0 && (
              <p className="text-lg">
                Last time: {previous[previous.length - 1]}. {result.score > previous[previous.length - 1] ? "You're improving on problems you've never seen." : "Not up this week. That's normal; one check-in is noisy, the trend is what counts."}
              </p>
            )}
            {result.adjusted && (
              <p className="rounded-lg bg-amber-wash px-4 py-3">{getLearner().program.adjustedBaseline?.reason}</p>
            )}
            <Link href="/progress" className="btn btn-primary">
              See your progress
            </Link>
          </section>
        )}
      </main>
    </>
  );
}
