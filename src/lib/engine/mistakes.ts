/**
 * The mistake log: every question the learner got wrong, grouped by question,
 * with its status, plus the statistics at the top of the Mistakes page.
 *
 * Built from logs the app already keeps (thinking-path steps, coding attempts,
 * warm-up answers, retries), so it covers everything since the learner started,
 * and it syncs and merges like the rest of their progress.
 *
 * A question key names one question:
 *   step:<problemId>:<brute|budget|bottleneck|tool>   a thinking-path step
 *   code:<problemId>                                  a coding problem
 *   pf:<pitfallId>                                    a warm-up question
 *   crux:<problemId>                                  a "which insight unlocks it" warm-up
 * Baseline and final tests are never logged here: their problems stay unseen.
 */
import {
  bank,
  MISTAKE_LABELS,
  MISTAKES,
  PATTERN_IDS,
  patternById,
  problemById,
  STEP_KINDS,
  STEP_LABELS,
  type MistakeType,
  type PatternId,
  type Pitfall,
  type Problem,
  type StepKind,
  type Verdict,
} from "@/lib/bank";
import { termsIn } from "@/lib/glossary";
import { dateKey } from "./rng";
import type { Context, LearnerState } from "./state";

export type QuestionKind = "step" | "code" | "pf" | "crux";

export interface QuestionRef {
  key: string;
  kind: QuestionKind;
  problemId: string;
  step?: StepKind;
  pitfallId?: string;
}

export const pitfallById: Record<string, Pitfall & { problemId: string }> = Object.fromEntries(
  bank.problems.flatMap((p) => p.pitfalls.map((pf) => [pf.id, { ...pf, problemId: p.id }])),
);

export function stepKey(problemId: string, step: StepKind): string {
  return `step:${problemId}:${step}`;
}
export const codeKey = (problemId: string) => `code:${problemId}`;
export const pitfallKey = (pitfallId: string) => `pf:${pitfallId}`;
export const cruxKey = (problemId: string) => `crux:${problemId}`;

/** Reads a question key; null if it doesn't name a question in the current bank. */
export function parseKey(key: string): QuestionRef | null {
  const i = key.indexOf(":");
  if (i < 0) return null;
  const kind = key.slice(0, i) as QuestionKind;
  const rest = key.slice(i + 1);
  if (kind === "step") {
    const j = rest.lastIndexOf(":");
    const problemId = rest.slice(0, j);
    const step = rest.slice(j + 1) as StepKind;
    if (!problemById[problemId]?.path || !STEP_KINDS.includes(step)) return null;
    return { key, kind, problemId, step };
  }
  if (kind === "code" || kind === "crux") return problemById[rest] ? { key, kind, problemId: rest } : null;
  if (kind === "pf") {
    const pf = pitfallById[rest];
    return pf ? { key, kind, problemId: pf.problemId, pitfallId: rest } : null;
  }
  return null;
}

export type MistakeStatus = "open" | "fixed" | "cleared";
export type MistakeSource = Context | "warmup" | "review";

export interface MistakeEntry {
  key: string;
  kind: QuestionKind;
  problemId: string;
  pattern: PatternId;
  step?: StepKind;
  /** Short label for the kind of question: "Bottleneck step", "Coding", "Warm-up". */
  label: string;
  /** The question as the learner saw it. */
  prompt: string;
  misses: number;
  answers: number;
  firstMissedAt: string;
  lastMissedAt: string;
  lastAnsweredAt: string;
  /** The most recent wrong answer (option index), when the question has options. */
  lastWrongPick?: number;
  status: MistakeStatus;
  sources: MistakeSource[];
  /** Coding only: the diagnosed mistake and test results of the latest failed attempt. */
  mistake?: MistakeType | null;
  testsPassed?: number;
  testsTotal?: number;
}

interface Answer {
  key: string;
  correct: boolean;
  at: string;
  pick?: number;
  source: MistakeSource;
  mistake?: MistakeType | null;
  testsPassed?: number;
  testsTotal?: number;
}

const LOGGED_CONTEXTS = new Set<Context>(["session", "daily", "checkin"]);

/** Every answer to a loggable question, oldest first. */
export function allAnswers(state: LearnerState): Answer[] {
  const out: Answer[] = [];
  for (const a of state.pathLog) {
    if (!LOGGED_CONTEXTS.has(a.context) || !problemById[a.problemId]?.path) continue;
    out.push({ key: stepKey(a.problemId, a.step), correct: a.tries === 1, at: a.at, pick: a.firstPick, source: a.context });
  }
  for (const a of state.attempts) {
    if (!LOGGED_CONTEXTS.has(a.context) || !problemById[a.problemId]) continue;
    out.push({
      key: codeKey(a.problemId),
      correct: a.solved,
      at: a.endedAt,
      source: a.context,
      mistake: a.mistake,
      testsPassed: a.testsPassed,
      testsTotal: a.testsTotal,
    });
  }
  for (const w of state.warmupLog) {
    const key = w.kind === "pitfall" ? pitfallKey(w.refId) : cruxKey(w.refId);
    if (!parseKey(key)) continue;
    out.push({ key, correct: w.correct, at: w.at, pick: w.pick, source: "warmup" });
  }
  for (const r of state.reviewLog) {
    if (!parseKey(r.key)) continue;
    out.push({ key: r.key, correct: r.correct, at: r.at, pick: r.pick, source: "review" });
  }
  return out.sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : 0));
}

export function questionLabel(ref: QuestionRef): string {
  if (ref.kind === "step") return `${STEP_LABELS[ref.step!].label} step`;
  if (ref.kind === "code") return "Coding";
  if (ref.kind === "crux") return "Warm-up: the insight";
  return "Warm-up";
}

export function questionPrompt(ref: QuestionRef): string {
  const p = problemById[ref.problemId];
  if (ref.kind === "step") return p.path!.steps.find((s) => s.kind === ref.step)?.prompt ?? "";
  if (ref.kind === "code") return `Solve ${p.title} in code.`;
  if (ref.kind === "crux") return `Which insight unlocks "${p.title}"?`;
  return pitfallById[ref.pitfallId!].q;
}

/** The log: one entry per question missed at least once, most recently missed first. */
export function mistakeLog(state: LearnerState): MistakeEntry[] {
  const byKey = new Map<string, Answer[]>();
  for (const a of allAnswers(state)) {
    const xs = byKey.get(a.key);
    if (xs) xs.push(a);
    else byKey.set(a.key, [a]);
  }
  const out: MistakeEntry[] = [];
  for (const [key, xs] of byKey) {
    const misses = xs.filter((a) => !a.correct);
    if (misses.length === 0) continue;
    const ref = parseKey(key)!;
    const p = problemById[ref.problemId];
    const lastMiss = misses[misses.length - 1];
    const last = xs[xs.length - 1];
    const clearedAt = state.cleared[key];
    const status: MistakeStatus = last.correct ? "fixed" : clearedAt && clearedAt >= lastMiss.at ? "cleared" : "open";
    out.push({
      key,
      kind: ref.kind,
      problemId: ref.problemId,
      pattern: p.pattern,
      step: ref.step,
      label: questionLabel(ref),
      prompt: questionPrompt(ref),
      misses: misses.length,
      answers: xs.length,
      firstMissedAt: misses[0].at,
      lastMissedAt: lastMiss.at,
      lastAnsweredAt: last.at,
      ...(typeof lastMiss.pick === "number" ? { lastWrongPick: lastMiss.pick } : {}),
      status,
      sources: [...new Set(misses.map((m) => m.source))],
      ...(ref.kind === "code" ? { mistake: lastMiss.mistake ?? null, testsPassed: lastMiss.testsPassed, testsTotal: lastMiss.testsTotal } : {}),
    });
  }
  return out.sort((a, b) => (a.lastMissedAt < b.lastMissedAt ? 1 : a.lastMissedAt > b.lastMissedAt ? -1 : 0));
}

// ------------------------------------------------------------------ statistics

export interface RateRow<K extends string> {
  id: K;
  answered: number;
  missed: number;
  rate: number; // missed / answered (0 when nothing answered)
  open: number; // open mistakes
}

export type AnswerGroup = StepKind | "code" | "warmup";

export interface MistakeStats {
  questions: number; // questions ever missed
  open: number;
  fixed: number;
  cleared: number;
  missesThisWeek: number;
  fixedThisWeek: number;
  answered: number; // first answers on loggable questions (not retries)
  byPattern: RateRow<PatternId>[]; // struggle first
  byGroup: RateRow<AnswerGroup>[];
  byMistake: { id: MistakeType; count: number }[];
  /** Tools picked when they didn't fit (wrong first picks on the tool step), by technique. */
  traps: { term: string; count: number }[];
  /** Wrong first tool picks by why they were wrong. */
  toolVerdicts: { slow: number; no: number };
  weeks: { start: string; missed: number; fixed: number }[]; // last 8 weeks, oldest first
  headline: string[];
}

const WEEK_MS = 7 * 86400000;

/** Smoothed miss rate used for ranking, so one miss out of one doesn't top the list. */
export function struggleScore(r: { answered: number; missed: number }): number {
  return (r.missed + 1) / (r.answered + 4);
}

function groupOf(key: string): AnswerGroup {
  if (key.startsWith("step:")) return key.slice(key.lastIndexOf(":") + 1) as StepKind;
  if (key.startsWith("code:")) return "code";
  return "warmup";
}

export const GROUP_LABELS: Record<AnswerGroup, string> = {
  brute: "Brute force",
  budget: "Budget",
  bottleneck: "Bottleneck",
  tool: "Tool",
  code: "Coding",
  warmup: "Warm-ups",
};

/** A short name for a tool option: its first glossary term, or the option text. */
export function trapName(text: string): string {
  const t = termsIn(text)[0];
  if (t) return t.term;
  return text.length > 48 ? `${text.slice(0, 46)}…` : text;
}

export function mistakeStats(state: LearnerState, now: Date = new Date()): MistakeStats {
  const log = mistakeLog(state);
  const answers = allAnswers(state).filter((a) => a.source !== "review");
  const weekAgo = new Date(now.getTime() - WEEK_MS).toISOString();
  const openByKey = new Set(log.filter((e) => e.status === "open").map((e) => e.key));

  const pat = new Map<PatternId, RateRow<PatternId>>(PATTERN_IDS.map((id) => [id, { id, answered: 0, missed: 0, rate: 0, open: 0 }]));
  const grp = new Map<AnswerGroup, RateRow<AnswerGroup>>(
    (["brute", "budget", "bottleneck", "tool", "code", "warmup"] as AnswerGroup[]).map((id) => [id, { id, answered: 0, missed: 0, rate: 0, open: 0 }]),
  );
  for (const a of answers) {
    const ref = parseKey(a.key)!;
    const pr = pat.get(problemById[ref.problemId].pattern)!;
    const gr = grp.get(groupOf(a.key))!;
    pr.answered++;
    gr.answered++;
    if (!a.correct) {
      pr.missed++;
      gr.missed++;
    }
  }
  for (const e of log) {
    if (e.status !== "open") continue;
    pat.get(e.pattern)!.open++;
    grp.get(groupOf(e.key))!.open++;
  }
  const finish = <K extends string>(r: RateRow<K>) => ({ ...r, rate: r.answered ? r.missed / r.answered : 0 });
  const byPattern = [...pat.values()]
    .map(finish)
    .filter((r) => r.answered > 0)
    .sort((a, b) => struggleScore(b) - struggleScore(a) || b.missed - a.missed);
  const byGroup = [...grp.values()].map(finish);

  // Mistake types: diagnosed coding mistakes, plus the type behind each missed warm-up.
  const mcount = new Map<MistakeType, number>();
  for (const a of state.attempts) if (a.mistake && LOGGED_CONTEXTS.has(a.context)) mcount.set(a.mistake, (mcount.get(a.mistake) ?? 0) + 1);
  for (const w of state.warmupLog) {
    if (w.correct || w.kind !== "pitfall") continue;
    const pf = pitfallById[w.refId];
    if (pf) mcount.set(pf.mistake, (mcount.get(pf.mistake) ?? 0) + 1);
  }
  const byMistake = MISTAKES.map((id) => ({ id, count: mcount.get(id) ?? 0 }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count);

  // Tool traps: which approaches get picked when they don't fit.
  const traps = new Map<string, number>();
  const toolVerdicts = { slow: 0, no: 0 };
  for (const a of state.pathLog) {
    if (a.step !== "tool" || a.tries === 1 || !LOGGED_CONTEXTS.has(a.context)) continue;
    const opt = problemById[a.problemId]?.path?.steps.find((s) => s.kind === "tool")?.options[a.firstPick];
    if (!opt) continue;
    const v: Verdict | undefined = opt.verdict ?? a.verdict;
    if (v === "slow") toolVerdicts.slow++;
    if (v === "no") toolVerdicts.no++;
    const name = trapName(opt.text);
    traps.set(name, (traps.get(name) ?? 0) + 1);
  }

  // Weekly trend: misses, and questions that went from missed to right.
  const weeks: MistakeStats["weeks"] = [];
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay()); // this week's Sunday
  for (let w = 7; w >= 0; w--) {
    const s = new Date(start.getTime() - w * WEEK_MS);
    weeks.push({ start: dateKey(s), missed: 0, fixed: 0 });
  }
  const weekIndex = (iso: string) => {
    const t = new Date(iso).getTime();
    for (let i = weeks.length - 1; i >= 0; i--) if (t >= new Date(`${weeks[i].start}T00:00:00`).getTime()) return i;
    return -1;
  };
  const missedBefore = new Set<string>();
  let fixedThisWeek = 0;
  for (const a of allAnswers(state)) {
    const i = weekIndex(a.at);
    if (!a.correct) {
      missedBefore.add(a.key);
      if (i >= 0 && a.source !== "review") weeks[i].missed++;
    } else if (missedBefore.has(a.key)) {
      missedBefore.delete(a.key);
      if (i >= 0) weeks[i].fixed++;
      if (a.at >= weekAgo) fixedThisWeek++;
    }
  }

  const stats: MistakeStats = {
    questions: log.length,
    open: openByKey.size,
    fixed: log.filter((e) => e.status === "fixed").length,
    cleared: log.filter((e) => e.status === "cleared").length,
    missesThisWeek: answers.filter((a) => !a.correct && a.at >= weekAgo).length,
    fixedThisWeek,
    answered: answers.length,
    byPattern,
    byGroup,
    byMistake,
    traps: [...traps.entries()].map(([term, count]) => ({ term, count })).sort((a, b) => b.count - a.count).slice(0, 5),
    toolVerdicts,
    weeks,
    headline: [],
  };
  stats.headline = headline(stats);
  return stats;
}

const pct = (x: number) => `${Math.round(x * 100)}%`;

/** One to three plain sentences: where it breaks most, and what to do about it. */
export function headline(s: MistakeStats): string[] {
  if (s.questions === 0) return [];
  const out: string[] = [];
  const topic = s.byPattern.find((r) => r.answered >= 3 && r.missed > 0);
  if (topic) {
    const second = s.byPattern.find((r) => r !== topic && r.answered >= 3 && r.missed > 0 && struggleScore(r) > 0.3);
    out.push(
      `You struggle most with ${patternById[topic.id].name.toLowerCase()} (${pct(topic.rate)} of answers missed)` +
        (second ? `, then ${patternById[second.id].name.toLowerCase()} (${pct(second.rate)}).` : "."),
    );
  }
  const steps = s.byGroup.filter((g) => STEP_KINDS.includes(g.id as StepKind) && g.answered >= 4);
  if (steps.length >= 2) {
    const weak = [...steps].sort((a, b) => struggleScore(b) - struggleScore(a))[0];
    if (weak.missed > 0) out.push(`The thinking step that breaks most often is ${STEP_LABELS[weak.id as StepKind].label.toLowerCase()}: ${STEP_LABELS[weak.id as StepKind].habit.toLowerCase()}.`);
  }
  const trap = s.traps[0];
  if (trap && trap.count >= 2) {
    const why = s.toolVerdicts.slow > s.toolVerdicts.no ? "too slow for the input size" : "not a fit for what the problem needs";
    out.push(`You reach for ${trap.term.toLowerCase()} when it doesn't fit (${trap.count} times). Most wrong tool picks were ${why}.`);
  } else if (s.byMistake[0] && s.byMistake[0].count >= 2) {
    const m = s.byMistake[0];
    out.push(`Most common mistake: ${MISTAKE_LABELS[m.id].label.toLowerCase()} (${m.count} times). ${MISTAKE_LABELS[m.id].advice}`);
  }
  return out.slice(0, 3);
}

/** Problems behind the open mistakes, grouped by pattern (for "practice these"). */
export function openByPattern(log: MistakeEntry[]): { pattern: PatternId; entries: MistakeEntry[] }[] {
  const m = new Map<PatternId, MistakeEntry[]>();
  for (const e of log) if (e.status === "open") m.set(e.pattern, [...(m.get(e.pattern) ?? []), e]);
  return [...m.entries()].map(([pattern, entries]) => ({ pattern, entries }));
}

/** What an explanation needs from the learner's history: their last wrong answer, and for warm-ups the seed of the options they saw. */
export function explainContextFor(state: LearnerState, key: string): { pick?: number; seed?: string; mistake?: MistakeType | null; testsPassed?: number; testsTotal?: number } {
  const entry = mistakeLog(state).find((e) => e.key === key);
  const ref = parseKey(key);
  let seed: string | undefined;
  if (ref?.kind === "crux") {
    const w = [...state.warmupLog].reverse().find((x) => x.kind === "crux" && x.refId === ref.problemId && (entry?.lastWrongPick === undefined || !x.correct));
    seed = w?.itemId;
  }
  const saved = state.notebook.find((e) => e.id === key);
  return {
    pick: entry?.lastWrongPick ?? saved?.pick,
    seed,
    mistake: entry?.mistake,
    testsPassed: entry?.testsPassed,
    testsTotal: entry?.testsTotal,
  };
}

export function problemOf(key: string): Problem | null {
  const ref = parseKey(key);
  return ref ? problemById[ref.problemId] : null;
}
