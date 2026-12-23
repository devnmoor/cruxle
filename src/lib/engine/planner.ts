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
import { recentWarmups, RETRY_DAYS, skill, type LearnerState, type WarmupItem } from "./state";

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

const DAY_MS = 86_400_000;
/** A thinking problem or warm-up question stays away at least this long before it can come back. */
export const REST_DAYS = 14;

/** When each problem was last coded, and last seen in any form. */
function history(state: LearnerState): { coded: Map<string, number>; seen: Map<string, number> } {
  const coded = new Map<string, number>();
  const seen = new Map<string, number>();
  const note = (m: Map<string, number>, id: string, at: string) => m.set(id, Math.max(m.get(id) ?? 0, Date.parse(at)));
  for (const a of state.attempts) {
    note(coded, a.problemId, a.endedAt);
    note(seen, a.problemId, a.endedAt);
  }
  for (const a of state.pathLog) note(seen, a.problemId, a.at);
  return { coded, seen };
}

/** 0 (solid) to 1 (weak), from both coding a topic and recognizing it. */
function weakness(state: LearnerState, pattern: PatternId): number {
  return 1 - (skill(state, `implement:${pattern}`).pL + skill(state, `recognize:${pattern}`).pL) / 2;
}

/**
 * The coding problem. One rule beats everything else: never one they've coded while
 * there's one they haven't. A due review is met by an unseen sibling, or by another
 * unseen problem on the same topic once the siblings are used up.
 */
export function chooseProblem(state: LearnerState, now: Date): PlannedProblem | null {
  const { coded, seen } = history(state);
  const fresh = practiceProblems.filter((p) => !coded.has(p.id));

  if (fresh.length === 0) {
    // Everything has been coded: the one from longest ago, never a recent one.
    const oldest = [...practiceProblems].sort((a, b) => coded.get(a.id)! - coded.get(b.id)!)[0];
    if (!oldest || now.getTime() - coded.get(oldest.id)! < REST_DAYS * DAY_MS) return null;
    return { problemId: oldest.id, reason: "review", pSolve: pSolve(state, oldest), why: "You've coded every problem here once. This is the one from longest ago, to check that it stuck." };
  }

  const yesterday = lastProblemPattern(state);
  const rand = mulberry32(hashString(`problem-${dateKey(now)}-${state.createdAt}`));
  const rank = (pool: Problem[]) =>
    pool
      .map((p) => {
        const ps = pSolve(state, p);
        let score = Math.abs(ps - TARGET_SOLVE_RATE);
        if (p.pattern === yesterday) score += 0.15; // interleave: avoid the same pattern two days running
        // Prefer opening a fresh family over its sibling, so siblings stay available for reviews.
        if (familyMembers(p.family).some((s) => coded.has(s.id))) score += 0.2;
        const last = seen.get(p.id);
        if (last !== undefined) score += now.getTime() - last < 5 * DAY_MS ? 0.6 : 0.15; // just reasoned through it
        score -= 0.6 * weakness(state, p.pattern); // practice what's weak
        score += rand() * 0.02; // stable tie-break
        return { p, score, ps };
      })
      .sort((a, b) => a.score - b.score);

  // 1) A family is due for review: same idea, a problem they haven't coded.
  for (const key of dueKeys(state.cards, now, "family:")) {
    const members = familyMembers(key.slice("family:".length));
    const sibling = rank(fresh.filter((p) => members.some((m) => m.id === p.id)))[0];
    if (sibling) {
      return {
        problemId: sibling.p.id,
        reason: "review",
        pSolve: sibling.ps,
        why: `Review: a sibling of a problem you met before. Same core idea, new story and numbers, so remembering the answer won't help.`,
      };
    }
  }

  // 2) Something new, near a 70% solve chance, interleaved and leaning to weak topics.
  const best = rank(fresh)[0];
  const reason = best.ps < 0.55 ? "stretch" : "new";
  return {
    problemId: best.p.id,
    reason,
    pSolve: best.ps,
    why:
      reason === "stretch"
        ? "A stretch problem on a topic you're still building, so expect to use a hint or two."
        : `Picked to be just past your comfort zone: about a ${Math.round(best.ps * 100)}% chance you solve it.`,
  };
}

/**
 * Pick problems for quick thinking paths: different topics from each other and from
 * the main problem, leaning to weak or due ones. Unseen problems always come first;
 * after that, only ones that have rested, starting with the longest ago.
 */
export function chooseQuickPaths(state: LearnerState, now: Date, count: number, exclude: string[] = []): string[] {
  const { seen } = history(state);
  const due = new Set(dueKeys(state.cards, now, "reason:").map((k) => k.slice("reason:".length)));
  const excludedPatterns = new Set(exclude.map((id) => problemById[id]?.pattern).filter(Boolean));
  const rand = mulberry32(hashString(`quick-${dateKey(now)}-${state.createdAt}-${state.pathLog.length}`));
  const scored = practiceProblems
    .filter((p) => !exclude.includes(p.id))
    .map((p) => {
      const pc = pCorrect(skill(state, `recognize:${p.pattern}`), paramsFor(`recognize:${p.pattern}`));
      let score = 1 - pc; // weaker patterns first
      if (due.has(p.pattern)) score += 0.5;
      if (excludedPatterns.has(p.pattern)) score -= 0.4;
      score += rand() * 0.3;
      const last = seen.get(p.id);
      const days = last === undefined ? Infinity : (now.getTime() - last) / DAY_MS;
      // Tiers never mix: unseen, then rested, then (only if it can't be helped) the least recent.
      const tier = days === Infinity ? 0 : days >= REST_DAYS ? 1 : 2;
      return { p, tier, score: tier === 2 ? days : score };
    })
    .sort((a, b) => a.tier - b.tier || b.score - a.score);
  const out: string[] = [];
  const used = new Set<PatternId>();
  for (const allowSameTopic of [false, true]) {
    for (const { p, tier } of scored) {
      if (out.length === count) return out;
      if (out.includes(p.id) || tier === 2 || (!allowSameTopic && used.has(p.pattern))) continue;
      out.push(p.id);
      used.add(p.pattern);
    }
  }
  // Fewer than `count` have rested: fill with the ones seen longest ago.
  for (const { p } of scored) if (out.length < count && !out.includes(p.id)) out.push(p.id);
  return out;
}

/** Warm-up: their own mistakes first; otherwise a question they haven't had lately, from a weak topic. */
export function chooseWarmup(state: LearnerState, now: Date, count: number): WarmupItem[] {
  const resting = recentWarmups(state, now);
  const queue = state.warmups
    .filter((w) => (w.tries > 0 ? now.getTime() - Date.parse(w.createdAt) >= (RETRY_DAYS - 0.5) * DAY_MS : !resting.has(w.refId)))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, count);
  if (queue.length > 0) return queue;

  const queued = new Set(state.warmups.map((w) => w.refId));
  const open = (id: string) => !resting.has(id) && !queued.has(id);
  const seed = `warm-${dateKey(now)}-${state.createdAt}`;
  const item = (kind: WarmupItem["kind"], refId: string, reason: string): WarmupItem[] => [{ id: `auto-${refId}-${dateKey(now)}`, kind, refId, reason, createdAt: now.toISOString(), tries: 0 }];
  const topics = seededShuffle([...PATTERN_IDS], seed).sort((a, b) => weakness(state, b) - weakness(state, a));
  const newcomer = !state.attempts.length && !state.pathLog.length;
  for (const t of topics) {
    const pool = practiceProblems.filter((q) => q.pattern === t).flatMap((q) => q.pitfalls).filter((pf) => open(pf.id));
    if (pool.length) return item("pitfall", seededShuffle(pool, seed)[0].id, newcomer ? "A classic trap to start with" : "A classic trap in one of your weaker patterns");
  }
  // Out of traps for now: recall the insight behind a problem they've met.
  const { seen } = history(state);
  const met = [...seen.keys()].filter((id) => problemById[id]?.pool === "practice" && open(id)).sort((a, b) => seen.get(a)! - seen.get(b)!);
  return met.length ? item("crux", met[0], "A problem you met a while ago") : [];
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
