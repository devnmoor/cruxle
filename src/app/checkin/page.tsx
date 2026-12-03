"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AssessmentRunner, type AssessmentRaw } from "@/components/AssessmentRunner";
import { AppHeader } from "@/components/ui";
import { familyMembers, practiceProblems, practiceSpot, problemById, spotById } from "@/lib/bank";
import { maybeAdjustBaseline } from "@/lib/engine/guarantee";
import { pSolve } from "@/lib/engine/planner";
import { dateKey, seededShuffle } from "@/lib/engine/rng";
import { unseenProblemScore } from "@/lib/engine/scoring";
import { applyAttempt, applySpotAnswer, newId, type LearnerState } from "@/lib/engine/state";
import { getLearner, updateLearner, useHydrated, useLearner } from "@/lib/store";

/** Weekly check-in: 6 spot items and 1 coding problem the learner has never seen. */
function pickCheckin(s: LearnerState, day: string): { spot: string[]; problems: string[] } {
  const seenSpot = new Set(s.spotLog.map((a) => a.itemId));
  const fresh = practiceSpot.filter((x) => !seenSpot.has(x.id));
  const pool = fresh.length >= 6 ? fresh : practiceSpot;
  const spot: string[] = [];
  const used = new Set<string>();
  for (const item of seededShuffle(pool, `checkin-${day}`)) {
    if (used.has(item.pattern)) continue;
    spot.push(item.id);
    used.add(item.pattern);
    if (spot.length === 6) break;
  }
  const tried = new Set(s.attempts.map((a) => a.problemId));
  const untouched = practiceProblems.filter((p) => familyMembers(p.family).every((m) => !tried.has(m.id)));
  const candidates = untouched.length ? untouched : practiceProblems.filter((p) => !tried.has(p.id));
  const best = [...candidates].sort((a, b) => Math.abs(pSolve(s, a) - 0.6) - Math.abs(pSolve(s, b) - 0.6))[0];
  return { spot, problems: best ? [best.id] : [] };
}

export default function CheckinPage() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const [result, setResult] = useState<{ score: number; adjusted: boolean } | null>(null);
  const plan = useMemo(() => (hydrated ? pickCheckin(getLearner(), dateKey()) : null), [hydrated]);

  if (!plan) return <AppHeader />;

  function complete(raw: AssessmentRaw) {
    const today = dateKey();
    const o = {
      spotRaw: raw.spot,
      spot: plan!.spot.map((id) => {
        const a = raw.spot.find((x) => x.itemId === id);
        return { patternCorrect: !!a && a.chosen === spotById[id].pattern, clueCorrect: !!a && a.chosen === spotById[id].pattern && a.clueCorrect };
      }),
      problems: plan!.problems.map((id) => {
        const w = raw.workspaces.find((x) => x.id === id)?.result;
        return { id, solved: !!w?.solved, passed: w?.testsPassed ?? 0, total: w?.testsTotal || problemById[id].tests.length };
      }),
      workspaces: raw.workspaces,
    };
    const score = unseenProblemScore(o.problems, o.spot);
    const now = new Date();
    let adjusted = false;
    updateLearner((s) => {
      let next = s;
      for (const r of o.spotRaw) next = applySpotAnswer(next, { ...r, pattern: spotById[r.itemId].pattern, at: now.toISOString(), context: "checkin", timerOn: true });
      for (const w of o.workspaces) {
        const p = practiceProblems.find((x) => x.id === w.id)!;
        next = applyAttempt(
          next,
          {
            id: newId("chk", now), problemId: p.id, family: p.family, pattern: p.pattern, context: "checkin",
            startedAt: new Date(now.getTime() - w.result.ms).toISOString(), endedAt: now.toISOString(),
            declaredPattern: null, plan: "", hintsUsed: 0, runs: w.result.runs, submissions: w.result.submissions,
            solved: w.result.solved, testsPassed: w.result.testsPassed, testsTotal: w.result.testsTotal,
            mistake: null, mistakeSource: "none", reasons: [], timerOn: true, ms: w.result.ms,
          },
          now,
        );
      }
      const spotAcc = o.spot.length ? o.spot.filter((x) => x.patternCorrect).length / o.spot.length : 0;
      next = { ...next, checkins: [...next.checkins, { date: today, score, spotAccuracy: spotAcc, problemId: plan!.problems[0], solved: o.problems.every((p) => p.solved) }] };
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
            content={{ minutes: 15, spot: plan.spot.map((id) => spotById[id]), problems: plan.problems.map((id) => problemById[id]) }}
            minutesHint={15}
            counts={{ spot: plan.spot.length, problems: plan.problems.length }}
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
