/**
 * The no-repeat check. Simulates many kinds of learners through a full six-week
 * Sprint and fails if any of them gets a repeat they shouldn't. It runs on every
 * change, so a new scheduling rule or a removed problem can't quietly bring repeats back.
 */
import { describe, expect, it } from "vitest";
import { MISTAKES, PATTERN_IDS, problemById, type MistakeType, type PatternId, type StepKind } from "@/lib/bank";
import { buildSessionPlan, REST_DAYS } from "@/lib/engine/planner";
import { mulberry32 } from "@/lib/engine/rng";
import { applyAttempt, applyStepAnswer, createLearner, resolveWarmup, RETRY_DAYS, schedulePathBlock, type AttemptRecord, type LearnerState, type StepAnswer } from "@/lib/engine/state";
import { SPRINT } from "@/lib/plan";

const DAY = 86_400_000;
const LEARNERS = 120;

interface Report {
  codingRepeats: number;
  daysWithoutCoding: number;
  shortestThinkGap: number;
  shortestWarmupGap: number;
  shortestRetryGap: number;
  daysWithoutWarmup: number;
  mistakes: number;
  mistakesBack: number;
  weakThink: number;
  weakCode: number;
  weakShare: number;
}

function simulate(n: number): Report {
  const r = mulberry32(n * 7919 + 1);
  const weak: PatternId[] = n % 4 === 0 ? [] : [PATTERN_IDS[n % 8], PATTERN_IDS[(n * 3 + 1) % 8]];
  const base = [0.05, 0.4, 0.7, 0.85, 1][n % 5]; // from "misses everything" to "perfect"
  const chance = (p: PatternId) => (weak.includes(p) ? Math.min(0.2, base) : base);
  const start = Date.parse("2027-01-11T17:00:00Z") + n * 61_000;
  let s: LearnerState = createLearner(new Date(start), `sim-${n}`);
  const coded = new Set<string>();
  const thought = new Map<string, number>();
  const warmed = new Map<string, number>();
  const pending = new Map<string, number>();
  const out: Report = { codingRepeats: 0, daysWithoutCoding: 0, shortestThinkGap: 99, shortestWarmupGap: 99, shortestRetryGap: 99, daysWithoutWarmup: 0, mistakes: 0, mistakesBack: 0, weakThink: 0, weakCode: 0, weakShare: new Set(weak).size / 8 };
  let think = 0;

  for (let d = 0; d < SPRINT.days; d++) {
    const now = new Date(start + d * DAY);
    const plan = buildSessionPlan(s, now);

    if (!plan.warmup.length) out.daysWithoutWarmup++;
    for (const w of plan.warmup) {
      if (pending.has(w.id)) {
        out.mistakesBack++;
        pending.delete(w.id);
      }
      const last = warmed.get(w.refId);
      if (last !== undefined) {
        if (w.tries > 0) out.shortestRetryGap = Math.min(out.shortestRetryGap, d - last);
        else out.shortestWarmupGap = Math.min(out.shortestWarmupGap, d - last);
      }
      warmed.set(w.refId, d);
      s = resolveWarmup(s, w, r() < 0.7, now, 0);
    }

    expect(new Set(plan.quick).size).toBe(2);
    const answers: StepAnswer[] = [];
    for (const id of plan.quick) {
      const p = problemById[id];
      think++;
      if (weak.includes(p.pattern)) out.weakThink++;
      if (thought.has(id)) out.shortestThinkGap = Math.min(out.shortestThinkGap, d - thought.get(id)!);
      thought.set(id, d);
      for (const step of ["brute", "budget", "bottleneck", "tool"] as StepKind[]) {
        const a: StepAnswer = { problemId: id, pattern: p.pattern, step, tries: r() < chance(p.pattern) ? 1 : 2, firstPick: 0, ms: 9000, at: now.toISOString(), context: "session", timerOn: true };
        answers.push(a);
        s = applyStepAnswer(s, a);
      }
    }
    s = schedulePathBlock(s, answers, now);

    if (!plan.problem) {
      out.daysWithoutCoding++;
      continue;
    }
    const p = problemById[plan.problem.problemId];
    if (coded.has(p.id)) out.codingRepeats++;
    coded.add(p.id);
    if (weak.includes(p.pattern)) out.weakCode++;
    const solved = r() < chance(p.pattern);
    const mistake: MistakeType | null = solved ? null : MISTAKES[Math.floor(r() * MISTAKES.length)];
    const att: AttemptRecord = {
      id: `a${d}`, problemId: p.id, family: p.family, pattern: p.pattern, context: "session", startedAt: now.toISOString(), endedAt: now.toISOString(), toolVerdict: "best", plan: "", hintsUsed: 0,
      runs: 1, submissions: 1, solved, testsPassed: 0, testsTotal: 9, mistake, mistakeSource: "auto", reasons: [], timerOn: true, ms: 1,
    };
    s = applyAttempt(s, att, now);
    if (!solved && d < SPRINT.days - 7) {
      out.mistakes++;
      pending.set(`w-a${d}`, d);
    }
  }
  out.weakThink /= think;
  out.weakCode /= SPRINT.days - out.daysWithoutCoding;
  return out;
}

describe(`${LEARNERS} learners through a ${SPRINT.days}-day Sprint`, () => {
  const all = Array.from({ length: LEARNERS }, (_, i) => simulate(i));
  const worst = (f: (r: Report) => number) => Math.min(...all.map(f));
  const weakOnes = all.filter((r) => r.weakShare > 0);
  const mean = (f: (r: Report) => number, of = all) => of.reduce((n, r) => n + f(r), 0) / of.length;

  it("never repeats a coding problem, and has one every day", () => {
    expect(all.reduce((n, r) => n + r.codingRepeats, 0)).toBe(0);
    expect(all.reduce((n, r) => n + r.daysWithoutCoding, 0)).toBe(0);
  });
  it("rests a thinking problem before it comes back", () => {
    expect(worst((r) => r.shortestThinkGap)).toBeGreaterThanOrEqual(REST_DAYS);
  });
  it("rests warm-up questions, and gives a missed one its second try a few days later", () => {
    expect(worst((r) => r.shortestWarmupGap)).toBeGreaterThanOrEqual(REST_DAYS);
    expect(worst((r) => r.shortestRetryGap)).toBeGreaterThanOrEqual(RETRY_DAYS);
    expect(mean((r) => r.daysWithoutWarmup)).toBeLessThan(1);
  });
  it("still brings mistakes back, and leans to weak topics", () => {
    expect(mean((r) => (r.mistakes ? r.mistakesBack / r.mistakes : 1))).toBeGreaterThan(0.8);
    expect(mean((r) => r.weakThink / r.weakShare, weakOnes)).toBeGreaterThan(1.1); // six problems a topic is what caps this
    expect(mean((r) => r.weakCode / r.weakShare, weakOnes)).toBeGreaterThan(1);
  });
});
