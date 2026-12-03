/**
 * Unseen Problem Score (baseline, week-6 final, weekly check-ins) and the
 * Readiness Score.
 *
 * Unseen Problem Score, 0-100:
 *   75 points for coding: split evenly across the form's problems. A full solve
 *      earns the full share; a partial solve earns up to 40% of it, in proportion
 *      to tests passed (so "almost" counts, but much less than "done").
 *   25 points for read-it-and-plan-it items: per item, 40% for the right
 *      running-time budget and 60% for an approach that works.
 */
import { PATTERN_IDS, type PatternId } from "@/lib/bank";
import { skill, type AssessmentResult, type LearnerState } from "./state";

export interface ProblemOutcome {
  id: string;
  solved: boolean;
  passed: number;
  total: number;
}

export interface ApproachOutcome {
  budgetCorrect: boolean;
  toolCorrect: boolean;
}

export function unseenProblemScore(problems: ProblemOutcome[], items: ApproachOutcome[]): number {
  const codeShare = problems.length ? 75 / problems.length : 0;
  let code = 0;
  for (const p of problems) {
    if (p.solved) code += codeShare;
    else if (p.total > 0) code += codeShare * 0.4 * (p.passed / p.total);
  }
  const itemShare = items.length ? 25 / items.length : 0;
  let read = 0;
  for (const s of items) {
    if (s.budgetCorrect) read += itemShare * 0.4;
    if (s.toolCorrect) read += itemShare * 0.6;
  }
  const total = (problems.length ? code : 0) + (items.length ? read : 0);
  // Scale if a section is missing (e.g. a check-in with no coding problem left).
  const max = (problems.length ? 75 : 0) + (items.length ? 25 : 0);
  return max === 0 ? 0 : Math.round((total / max) * 1000) / 10;
}

export function assessmentResult(
  form: "A" | "B",
  date: string,
  problems: ProblemOutcome[],
  items: ApproachOutcome[],
): AssessmentResult {
  return {
    form,
    date,
    score: unseenProblemScore(problems, items),
    solved: problems.filter((p) => p.solved).length,
    problems,
    itemsBudgetCorrect: items.filter((s) => s.budgetCorrect).length,
    itemsToolCorrect: items.filter((s) => s.toolCorrect).length,
    itemsTotal: items.length,
  };
}

/**
 * Pattern weights for the Readiness Score (sum to 1). These are placeholder
 * assumptions, not measured frequencies: replace them with data from the pilot
 * and from tagged interview reports.
 */
export const PATTERN_WEIGHT: Record<PatternId, number> = {
  hash_map: 0.17,
  two_pointers: 0.12,
  sliding_window: 0.12,
  bfs_dfs: 0.16,
  binary_search: 0.11,
  dp_1d: 0.12,
  heap: 0.1,
  intervals: 0.1,
};

/**
 * Readiness Score, 0-100. Blends mastery estimates with performance on problems
 * you'd never seen (the part that actually predicts interviews). When there's
 * no unseen-problem data yet, it's capped at 60 so the number can't look
 * better than the evidence.
 */
export function readiness(state: LearnerState): { score: number; recognition: number; implementation: number; unseen: number | null } {
  let rec = 0;
  let impl = 0;
  for (const p of PATTERN_IDS) {
    rec += PATTERN_WEIGHT[p] * skill(state, `recognize:${p}`).pL;
    impl += PATTERN_WEIGHT[p] * skill(state, `implement:${p}`).pL;
  }
  const recent = [
    ...(state.program.baseline ? [{ date: state.program.baseline.date, score: state.program.baseline.score }] : []),
    ...state.checkins.map((c) => ({ date: c.date, score: c.score })),
    ...(state.program.final ? [{ date: state.program.final.date, score: state.program.final.score }] : []),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const unseen = recent.length ? recent[recent.length - 1].score / 100 : null;
  const score =
    unseen === null ? Math.min(60, 100 * (0.4 * rec + 0.6 * impl)) : 100 * (0.2 * rec + 0.3 * impl + 0.5 * unseen);
  return { score: Math.round(score), recognition: rec, implementation: impl, unseen };
}
