/**
 * Builds today's session.
 *
 *  Warm-up (3 min)          1-2 questions built from your own recent mistakes
 *  Think it through (5)     2 thinking paths on other problems, no coding, mixed patterns
 *  One real problem (10)    a review sibling if one is due, otherwise new, near a 70% solve
 *                           chance; its path is scaffolded by your level in that pattern
 *  Debrief (2)              "the trick was ___"
 *
 * "Busy day" mode (10 min) keeps the warm-up and three thinking paths, no coding,
 * so it works on a phone.
 */
import {
  bank,
  familyMembers,
  PATTERN_IDS,
  practiceProblems,
  problemById,
  type PatternId,
  type Problem,
} from "@/lib/bank";
import { paramsFor, pCorrect } from "./bkt";
import { dateKey, hashString, mulberry32, seededShuffle } from "./rng";
import { dueKeys } from "./scheduler";
import { skill, type LearnerState, type WarmupItem } from "./state";

export const TARGET_SOLVE_RATE = 0.7;

export interface PlannedProblem {
  problemId: string;
  reason: "review" | "new" | "stretch";
  pSolve: number;
  why: string;
}

export interface SessionPlan {
  date: string;
  mode: "full" | "busy";
  warmup: WarmupItem[];
  quick: string[]; // problem ids for thinking paths without coding
  problem: PlannedProblem | null;
}

/**
 * How much help the main problem's path gives, per pattern, faded by mastery:
 *  0 guided      every step is multiple choice with feedback
 *  1 lighter     write your approach first, then confirm budget and tool
 *  2 independent write your approach, pick the tool, and code; steps only on request
 */
export type ScaffoldLevel = 0 | 1 | 2;
export function scaffoldLevel(state: LearnerState, pattern: PatternId): ScaffoldLevel {
  const rec = skill(state, `recognize:${pattern}`);
  const impl = skill(state, `implement:${pattern}`);
  if (rec.n < 2 || rec.pL < 0.55) return 0;
  if (rec.pL >= 0.85 && impl.pL >= 0.6 && impl.n >= 2) return 2;
  return 1;
}

/** Ability on the 1-5 difficulty scale, from implementation mastery (and a little recognition). */
export function ability(state: LearnerState, pattern: PatternId): number {
  const impl = skill(state, `implement:${pattern}`).pL;
  const rec = skill(state, `recognize:${pattern}`).pL;
  return 1 + 3.6 * impl + 0.4 * rec;
}

/** Logistic model: ability equal to difficulty gives about a 70% solve chance. */
export function pSolve(state: LearnerState, problem: Problem): number {
  const x = 1.25 * (ability(state, problem.pattern) - problem.difficulty) + 0.85;
  return 1 / (1 + Math.exp(-x));
}

function lastProblemPattern(state: LearnerState): PatternId | null {
  const last = [...state.attempts].reverse().find((a) => a.context === "session");
  return last ? last.pattern : null;
}

function attemptedIds(state: LearnerState): Set<string> {
  return new Set(state.attempts.map((a) => a.problemId));
}

export function chooseProblem(state: LearnerState, now: Date): PlannedProblem | null {
  const tried = attemptedIds(state);
  const yesterday = lastProblemPattern(state);

  // 1) A family is due for review: serve the sibling seen least (ideally never).
  for (const key of dueKeys(state.cards, now, "family:")) {
    const family = key.slice("family:".length);
    const members = familyMembers(family).filter((p) => p.pool === "practice");
    const unseen = members.filter((p) => !tried.has(p.id));
    const pick = (unseen.length ? unseen : members).sort((a, b) => lastSeen(state, a.id) - lastSeen(state, b.id))[0];
    if (pick) {
      return {
        problemId: pick.id,
        reason: "review",
        pSolve: pSolve(state, pick),
        why: `Review: a sibling of a problem you met before. Same core idea, new story and numbers, so remembering the answer won't help.`,
      };
    }
  }

  // 2) Something new, as close to a 70% solve chance as possible, interleaved and leaning to weak patterns.
  const candidates = practiceProblems.filter((p) => !tried.has(p.id));
  if (candidates.length === 0) return null;
  const rand = mulberry32(hashString(`problem-${dateKey(now)}-${state.createdAt}`));
  let best: { p: Problem; score: number; ps: number } | null = null;
  for (const p of candidates) {
    const ps = pSolve(state, p);
    let score = Math.abs(ps - TARGET_SOLVE_RATE);
    if (p.pattern === yesterday) score += 0.15; // interleave: avoid the same pattern two days running
    // Prefer opening a fresh family over its sibling, so siblings stay available for reviews.
    if (familyMembers(p.family).some((s) => tried.has(s.id))) score += 0.2;
    score -= 0.05 * (1 - skill(state, `implement:${p.pattern}`).pL); // nudge toward weaker patterns
    score += rand() * 0.02; // stable tie-break
    if (!best || score < best.score) best = { p, score, ps };
  }
  if (!best) return null;
  const reason = best.ps < 0.55 ? "stretch" : "new";
  return {
    problemId: best.p.id,
    reason,
    pSolve: best.ps,
    why:
      reason === "stretch"
        ? "A stretch problem: nothing easier is left in this pattern, so expect to use a hint or two."
        : `Picked to be just past your comfort zone: about a ${Math.round(best.ps * 100)}% chance you solve it.`,
  };
}

function lastSeen(state: LearnerState, problemId: string): number {
  const a = [...state.attempts].reverse().find((x) => x.problemId === problemId);
  return a ? new Date(a.endedAt).getTime() : 0;
}

/**
 * Pick problems for quick thinking paths: different patterns from each other and
 * from the main problem, leaning to weak or due patterns, avoiding paths seen in
 * the last week when possible.
 */
export function chooseQuickPaths(state: LearnerState, now: Date, count: number, exclude: string[] = []): string[] {
  const weekAgo = now.getTime() - 7 * 86400000;
  const recent = new Set(state.pathLog.filter((a) => new Date(a.at).getTime() >= weekAgo).map((a) => a.problemId));
  const due = new Set(dueKeys(state.cards, now, "reason:").map((k) => k.slice("reason:".length)));
  const excludedPatterns = new Set(exclude.map((id) => problemById[id]?.pattern).filter(Boolean));
  const rand = mulberry32(hashString(`quick-${dateKey(now)}-${state.createdAt}-${state.pathLog.length}`));
  const scored = practiceProblems
    .filter((p) => !exclude.includes(p.id))
    .map((p) => {
      const pc = pCorrect(skill(state, `recognize:${p.pattern}`), paramsFor(`recognize:${p.pattern}`));
      let score = 1 - pc; // weaker patterns first
      if (due.has(p.pattern)) score += 0.5;
      if (recent.has(p.id)) score -= 1;
      if (excludedPatterns.has(p.pattern)) score -= 0.4;
      return { p, score: score + rand() * 0.3 };
    })
    .sort((a, b) => b.score - a.score);
  const out: string[] = [];
  const used = new Set<PatternId>();
  for (const { p } of scored) {
    if (used.has(p.pattern)) continue;
    out.push(p.id);
    used.add(p.pattern);
    if (out.length === count) break;
  }
  return out;
}

/** Warm-up: your own mistakes first; with an empty queue, a pitfall from your weakest pattern. */
export function chooseWarmup(state: LearnerState, now: Date, count: number): WarmupItem[] {
  const queue = [...state.warmups].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, count);
  if (queue.length > 0) return queue;
  const weakest = [...PATTERN_IDS].sort(
    (a, b) => skill(state, `implement:${a}`).pL - skill(state, `implement:${b}`).pL,
  );
  const seenPitfalls = new Set(state.warmups.map((w) => w.refId));
  for (const p of weakest) {
    const pool = practiceProblems.filter((q) => q.pattern === p).flatMap((q) => q.pitfalls).filter((pf) => !seenPitfalls.has(pf.id));
    if (pool.length) {
      const pf = seededShuffle(pool, `warm-${dateKey(now)}`)[0];
      return [{ id: `auto-${pf.id}-${dateKey(now)}`, kind: "pitfall", refId: pf.id, reason: state.attempts.length || state.pathLog.length ? "A classic trap in one of your weaker patterns" : "A classic trap to start with", createdAt: now.toISOString(), tries: 0 }];
    }
  }
  return [];
}

export function buildSessionPlan(state: LearnerState, now: Date, mode: "full" | "busy" = "full"): SessionPlan {
  const problem = mode === "busy" ? null : chooseProblem(state, now);
  return {
    date: dateKey(now),
    mode,
    warmup: chooseWarmup(state, now, mode === "busy" ? 1 : 2),
    quick: chooseQuickPaths(state, now, mode === "busy" ? 3 : 2, problem ? [problem.problemId] : []),
    problem,
  };
}

/** For crux warm-ups: the right crux plus three cruxes from other patterns. */
export function cruxQuestion(problemId: string, seed: string): { options: string[]; answer: number } {
  const p = problemById[problemId];
  const others = seededShuffle(
    bank.problems.filter((q) => q.pattern !== p.pattern && q.pool === "practice"),
    seed,
  )
    .filter((q, i, arr) => arr.findIndex((r) => r.pattern === q.pattern) === i)
    .slice(0, 3)
    .map((q) => q.crux);
  const options = seededShuffle([p.crux, ...others], `${seed}-o`);
  return { options, answer: options.indexOf(p.crux) };
}
