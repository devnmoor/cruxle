/**
 * The learner model and pure reducers. Everything here is deterministic and
 * side-effect free so it can be unit-tested and later moved to a server.
 */
import type { ClockPrefs } from "./clock";
import {
  familyMembers,
  MISTAKES,
  practiceProblems,
  problemById,
  type MistakeType,
  type PatternId,
  type Pitfall,
  type StepKind,
  type Verdict,
} from "@/lib/bank";
import { initial, paramsFor, update, type BktState, type SkillId } from "./bkt";
import type { Diagnosis } from "./diagnosis";
import { hashString } from "./rng";
import { gradeAttempt, gradeBlock, review, type SerializedCard } from "./scheduler";

export type Goal = "internship" | "new_grad" | "career_switch" | "staying_sharp";
export type Context = "session" | "daily" | "checkin" | "assessment";

/** One step of a thinking path: right on the first try or not, and how many tries it took. */
export interface StepAnswer {
  problemId: string;
  pattern: PatternId;
  step: StepKind;
  tries: number; // 1 = right first time
  firstPick: number; // option index of the first pick
  verdict?: Verdict; // tool step: verdict of the first pick
  ms: number; // time to first pick
  at: string;
  context: Context;
  timerOn: boolean;
}

export interface AttemptRecord {
  id: string;
  problemId: string;
  family: string;
  pattern: PatternId;
  context: Context;
  startedAt: string;
  endedAt: string;
  toolVerdict: Verdict | null; // the approach picked before coding
  plan: string;
  hintsUsed: number;
  runs: number;
  submissions: number;
  solved: boolean;
  testsPassed: number;
  testsTotal: number;
  mistake: MistakeType | null;
  mistakeSource: Diagnosis["source"];
  reasons: string[];
  insight?: string;
  insightScore?: number;
  timerOn: boolean;
  ms: number; // time with the question on screen; pauses are kept apart, restarts change nothing
  pausedMs?: number;
  pauses?: number;
  clockRestarts?: number;
}

export interface WarmupItem {
  id: string;
  kind: "pitfall" | "crux";
  refId: string; // pitfall id, or problem id for crux questions
  reason: string;
  createdAt: string;
  tries: number;
}

/** A warm-up question answered (pitfall or "which insight unlocks it"). */
export interface WarmupAnswer {
  itemId: string; // the queue item; seeds the options of "crux" questions
  kind: "pitfall" | "crux";
  refId: string; // pitfall id, or problem id for crux questions
  pick: number;
  correct: boolean;
  at: string;
}

/** A question retried from the mistake log. Kept apart from pathLog so retries don't count as fresh evidence. */
export interface ReviewAnswer {
  key: string; // question key (see engine/mistakes.ts)
  pick: number;
  correct: boolean;
  at: string;
}

/** A saved step-by-step explanation. One per question; deleting keeps a tombstone so other devices drop it too. */
export interface NotebookEntry {
  id: string; // = question key
  savedAt: string;
  updatedAt: string;
  note: string; // the learner's own words
  pick?: number; // the wrong answer they gave, when saved from a mistake
  deletedAt?: string;
}

export interface DayLog {
  activeMs: number;
  sessionDone: boolean;
  busyDay: boolean;
  repaired?: boolean;
}

export interface AssessmentResult {
  form: "A" | "B";
  date: string;
  score: number; // 0-100 Unseen Problem Score
  solved: number;
  problems: { id: string; solved: boolean; passed: number; total: number }[];
  itemsBudgetCorrect: number; // read-and-plan items: budget step right
  itemsToolCorrect: number; // read-and-plan items: a fitting approach picked
  itemsTotal: number;
  receipt?: string; // signed by the server for baseline/final
}

export interface CheckinResult {
  date: string;
  score: number;
  approachAccuracy: number;
  problemId?: string;
  solved: boolean;
}

export interface DailyResult {
  date: string;
  number: number;
  problemId: string;
  answers: { step: StepKind; tries: number }[];
  ms: number;
}

export interface LearnerState {
  v: 2;
  createdAt: string;
  updatedAt?: string;
  /** Set when the learner erased their progress, so other devices drop what came before. */
  resetAt?: string;
  profile: { name?: string; goal?: Goal; interviewDate?: string; onboarded?: boolean; walkthroughDone?: boolean };
  program: {
    startedOn?: string;
    formOrder: ["A", "B"] | ["B", "A"];
    baseline?: AssessmentResult;
    final?: AssessmentResult;
    adjustedBaseline?: { score: number; reason: string; on: string };
  };
  skills: Partial<Record<SkillId, BktState>>;
  cards: Record<string, SerializedCard>;
  attempts: AttemptRecord[];
  pathLog: StepAnswer[];
  warmups: WarmupItem[];
  days: Record<string, DayLog>;
  repairsUsed: number;
  checkins: CheckinResult[];
  daily: Record<string, DailyResult>;
  warmupLog: WarmupAnswer[];
  reviewLog: ReviewAnswer[];
  notebook: NotebookEntry[];
  /** Mistakes the learner marked "got it" (question key -> when). Missing it again reopens it. */
  cleared: Record<string, string>;
  settings: { timer: boolean; voice?: boolean; clock?: ClockPrefs };
}

export function createLearner(now: Date, seed = String(now.getTime())): LearnerState {
  return {
    v: 2,
    createdAt: now.toISOString(),
    profile: {},
    program: { formOrder: hashString(seed) % 2 === 0 ? ["A", "B"] : ["B", "A"] },
    skills: {},
    cards: {},
    attempts: [],
    pathLog: [],
    warmups: [],
    days: {},
    repairsUsed: 0,
    checkins: [],
    daily: {},
    warmupLog: [],
    reviewLog: [],
    notebook: [],
    cleared: {},
    settings: { timer: true },
  };
}

export function skill(state: LearnerState, id: SkillId): BktState {
  return state.skills[id] ?? initial(id);
}

function bump(state: LearnerState, id: SkillId, correct: boolean, at: string): LearnerState["skills"] {
  return { ...state.skills, [id]: update(skill(state, id), correct, paramsFor(id), at) };
}

// ------------------------------------------------------------------ thinking paths

/** Record one step. The tool step trains recognize:<pattern>; the others train cross-pattern habits. */
export function applyStepAnswer(state: LearnerState, a: StepAnswer): LearnerState {
  const id: SkillId = a.step === "tool" ? `recognize:${a.pattern}` : `step:${a.step}`;
  const skills = bump(state, id, a.tries === 1, a.at);
  return { ...state, skills, pathLog: [...state.pathLog, a].slice(-6000) };
}

/** One answered path step (from the ThinkingPath component) as a log entry. */
export function stepAnswerFrom(
  p: { id: string; pattern: PatternId },
  a: { step: StepKind; tries: number; firstPick: number; verdict?: Verdict; ms: number },
  context: Context,
  timerOn: boolean,
): StepAnswer {
  return { problemId: p.id, pattern: p.pattern, step: a.step, tries: a.tries, firstPick: a.firstPick, verdict: a.verdict, ms: a.ms, at: new Date().toISOString(), context, timerOn };
}

/** After a block of paths, schedule each pattern's reasoning card once (FSRS). */
export function schedulePathBlock(state: LearnerState, answers: StepAnswer[], now: Date): LearnerState {
  const byPattern = new Map<PatternId, { c: number; t: number }>();
  for (const a of answers) {
    if (a.step !== "tool") continue;
    const s = byPattern.get(a.pattern) ?? { c: 0, t: 0 };
    s.t += 1;
    s.c += a.tries === 1 ? 1 : 0;
    byPattern.set(a.pattern, s);
  }
  let cards = state.cards;
  for (const [p, s] of byPattern) cards = review(cards, `reason:${p}`, gradeBlock(s.c, s.t), now);
  return { ...state, cards };
}

/** Upgrade saved progress from earlier versions (v1 had label-quiz answers). */
export function migrate(raw: unknown): LearnerState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v === 2) return { ...createLearner(new Date(String(r.createdAt))), ...(r as unknown as LearnerState) };
  if (r.v === 1) {
    const { spotLog: _spotLog, daily: _daily, ...rest } = r as Record<string, unknown>;
    const attempts = ((rest.attempts as Record<string, unknown>[]) ?? []).map((a) => {
      const { declaredPattern: _d, ...keep } = a;
      return { ...keep, toolVerdict: null };
    });
    return { ...createLearner(new Date(String(r.createdAt))), ...(rest as object), attempts, v: 2, pathLog: [], daily: {} } as unknown as LearnerState;
  }
  return null;
}

// ------------------------------------------------------------------ coding attempts

export function applyAttempt(state: LearnerState, att: AttemptRecord, now: Date): LearnerState {
  const at = now.toISOString();
  // Implementation skill: solved with at most one nudge counts as success.
  let skills = bump(state, `implement:${att.pattern}`, att.solved && att.hintsUsed <= 1, at);
  // (Recognition from the plan before coding is recorded by its tool step, via applyStepAnswer.)
  // Mistake-type skills: every attempt is evidence for or against each habit.
  for (const m of MISTAKES) {
    skills = bump({ ...state, skills }, `avoid:${m}`, att.mistake !== m, at);
  }
  let cards = state.cards;
  if (att.context === "session") {
    cards = review(cards, `family:${att.family}`, gradeAttempt(att.solved, att.hintsUsed), now);
  }
  let warmups = state.warmups;
  if (att.mistake) {
    // A trap they just had would only test memory, so take another one, or this problem's own insight.
    const taken = recentWarmups(state, now);
    warmups.forEach((w) => taken.add(w.refId));
    const pf = pickPitfall(att.problemId, att.mistake, taken);
    const refId = pf?.id ?? att.problemId;
    if (!taken.has(refId)) {
      warmups = [
        ...warmups,
        { id: `w-${att.id}`, kind: pf ? "pitfall" : "crux", refId, reason: `From ${problemById[att.problemId].title}: ${att.mistake.replace("_", " ")}`, createdAt: at, tries: 0 },
      ];
    }
  }
  return { ...state, skills, cards, warmups: warmups.slice(-12), attempts: [...state.attempts, att].slice(-1000) };
}

/** A warm-up question stays away this long once answered; a missed one gets its second try after RETRY_DAYS. */
const WARMUP_REST_DAYS = 14;
export const RETRY_DAYS = 3;

export function recentWarmups(state: LearnerState, now: Date): Set<string> {
  const since = now.getTime() - (WARMUP_REST_DAYS - 0.5) * 86_400_000;
  return new Set(state.warmupLog.filter((w) => Date.parse(w.at) > since).map((w) => w.refId));
}

/** Best warm-up question for a mistake: same problem, then its siblings, then same pattern, then anywhere. */
export function pickPitfall(problemId: string, mistake: MistakeType, taken: Set<string> = new Set()): Pitfall | null {
  const p = problemById[problemId];
  const tiers: Pitfall[][] = [
    p.pitfalls,
    familyMembers(p.family).flatMap((s) => s.pitfalls),
    practiceProblems.filter((q) => q.pattern === p.pattern).flatMap((q) => q.pitfalls),
    practiceProblems.flatMap((q) => q.pitfalls),
  ];
  for (const tier of tiers) {
    const hit = tier.find((pf) => pf.mistake === mistake && !taken.has(pf.id));
    if (hit) return hit;
  }
  return null;
}

export function applyDebrief(state: LearnerState, attemptId: string, insight: string, score: number, now: Date): LearnerState {
  const attempts = state.attempts.map((a) => (a.id === attemptId ? { ...a, insight, insightScore: score } : a));
  const att = state.attempts.find((a) => a.id === attemptId);
  let warmups = state.warmups;
  if (att && score < 0.5 && !warmups.some((w) => w.kind === "crux" && w.refId === att.problemId)) {
    warmups = [
      ...warmups,
      { id: `c-${attemptId}`, kind: "crux", refId: att.problemId, reason: `Your "the trick was" for ${problemById[att.problemId].title} missed the key idea`, createdAt: now.toISOString(), tries: 0 },
    ];
  }
  return { ...state, attempts, warmups };
}

/** Takes the item itself, because general warm-ups are never in the queue but still have to be remembered. */
export function resolveWarmup(state: LearnerState, w: WarmupItem, correct: boolean, now: Date, pick?: number): LearnerState {
  const warmupLog =
    typeof pick === "number"
      ? [...state.warmupLog, { itemId: w.id, kind: w.kind, refId: w.refId, pick, correct, at: now.toISOString() }].slice(-2000)
      : state.warmupLog;
  state = { ...state, warmupLog };
  let warmups = state.warmups.filter((x) => x.id !== w.id);
  if (!correct && w.tries < 1) {
    // Missed: bring it back once more, a few days later.
    warmups = [...warmups, { ...w, id: `again-${w.id}`, reason: "You missed this one a few days ago", tries: w.tries + 1, createdAt: now.toISOString() }];
  }
  return { ...state, warmups };
}

// ------------------------------------------------------------------ mistake log and notebook

export function applyReviewAnswer(state: LearnerState, a: ReviewAnswer): LearnerState {
  return { ...state, reviewLog: [...state.reviewLog, a].slice(-2000) };
}

export function setCleared(state: LearnerState, key: string, cleared: boolean, now: Date): LearnerState {
  const next = { ...state.cleared };
  if (cleared) next[key] = now.toISOString();
  else delete next[key];
  return { ...state, cleared: next };
}

export function saveToNotebook(state: LearnerState, key: string, now: Date, pick?: number): LearnerState {
  const at = now.toISOString();
  const existing = state.notebook.find((e) => e.id === key);
  const entry: NotebookEntry = existing
    ? { ...existing, updatedAt: at, savedAt: existing.deletedAt ? at : existing.savedAt, deletedAt: undefined, ...(pick !== undefined ? { pick } : {}) }
    : { id: key, savedAt: at, updatedAt: at, note: "", ...(pick !== undefined ? { pick } : {}) };
  if (!entry.deletedAt) delete entry.deletedAt;
  return { ...state, notebook: [...state.notebook.filter((e) => e.id !== key), entry] };
}

export function setNotebookNote(state: LearnerState, key: string, note: string, now: Date): LearnerState {
  return {
    ...state,
    notebook: state.notebook.map((e) => (e.id === key ? { ...e, note: note.slice(0, 4000), updatedAt: now.toISOString() } : e)),
  };
}

export function removeFromNotebook(state: LearnerState, key: string, now: Date): LearnerState {
  const at = now.toISOString();
  return { ...state, notebook: state.notebook.map((e) => (e.id === key ? { ...e, deletedAt: at, updatedAt: at } : e)) };
}

export function inNotebook(state: LearnerState, key: string): boolean {
  return state.notebook.some((e) => e.id === key && !e.deletedAt);
}

// ------------------------------------------------------------------ days, streaks, minutes

export function addActiveMs(state: LearnerState, day: string, ms: number): LearnerState {
  const d = state.days[day] ?? { activeMs: 0, sessionDone: false, busyDay: false };
  return { ...state, days: { ...state.days, [day]: { ...d, activeMs: d.activeMs + Math.max(0, ms) } } };
}

export function markSessionDone(state: LearnerState, day: string, busy: boolean): LearnerState {
  const d = state.days[day] ?? { activeMs: 0, sessionDone: false, busyDay: false };
  return { ...state, days: { ...state.days, [day]: { ...d, sessionDone: true, busyDay: d.sessionDone ? d.busyDay && busy : busy } } };
}

export function newId(prefix: string, now: Date): string {
  return `${prefix}-${now.getTime().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
}
