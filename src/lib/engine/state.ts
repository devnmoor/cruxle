/**
 * The learner model and pure reducers. Everything here is deterministic and
 * side-effect free so it can be unit-tested and later moved to a server.
 */
import {
  familyMembers,
  MISTAKES,
  practiceProblems,
  problemById,
  type MistakeType,
  type PatternId,
  type Pitfall,
} from "@/lib/bank";
import { initial, paramsFor, update, type BktState, type SkillId } from "./bkt";
import type { Diagnosis } from "./diagnosis";
import { hashString } from "./rng";
import { gradeAttempt, gradeSpot, review, type SerializedCard } from "./scheduler";

export type Goal = "internship" | "new_grad" | "career_switch" | "staying_sharp";
export type Context = "session" | "daily" | "checkin" | "assessment";

export interface SpotAnswer {
  itemId: string;
  pattern: PatternId;
  chosen: PatternId;
  clueCorrect: boolean;
  ms: number;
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
  declaredPattern: PatternId | null;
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
  ms: number;
}

export interface WarmupItem {
  id: string;
  kind: "pitfall" | "crux";
  refId: string; // pitfall id, or problem id for crux questions
  reason: string;
  createdAt: string;
  tries: number;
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
  spotPatternCorrect: number;
  spotClueCorrect: number;
  spotTotal: number;
  receipt?: string; // signed by the server for baseline/final
}

export interface CheckinResult {
  date: string;
  score: number;
  spotAccuracy: number;
  problemId?: string;
  solved: boolean;
}

export interface DailyResult {
  date: string;
  number: number;
  answers: { itemId: string; pattern: PatternId; chosen: PatternId; clueCorrect: boolean }[];
  ms: number;
}

export interface LearnerState {
  v: 1;
  createdAt: string;
  profile: { name?: string; goal?: Goal; interviewDate?: string; onboarded?: boolean };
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
  spotLog: SpotAnswer[];
  warmups: WarmupItem[];
  days: Record<string, DayLog>;
  repairsUsed: number;
  checkins: CheckinResult[];
  daily: Record<string, DailyResult>;
  settings: { timer: boolean };
}

export function createLearner(now: Date, seed = String(now.getTime())): LearnerState {
  return {
    v: 1,
    createdAt: now.toISOString(),
    profile: {},
    program: { formOrder: hashString(seed) % 2 === 0 ? ["A", "B"] : ["B", "A"] },
    skills: {},
    cards: {},
    attempts: [],
    spotLog: [],
    warmups: [],
    days: {},
    repairsUsed: 0,
    checkins: [],
    daily: {},
    settings: { timer: true },
  };
}

export function skill(state: LearnerState, id: SkillId): BktState {
  return state.skills[id] ?? initial(id);
}

function bump(state: LearnerState, id: SkillId, correct: boolean, at: string): LearnerState["skills"] {
  return { ...state.skills, [id]: update(skill(state, id), correct, paramsFor(id), at) };
}

// ------------------------------------------------------------------ spot the pattern

export function applySpotAnswer(state: LearnerState, a: SpotAnswer): LearnerState {
  // The daily game is a shared public puzzle; it counts toward recognition skill too.
  const skills = bump(state, `recognize:${a.pattern}`, a.chosen === a.pattern, a.at);
  return { ...state, skills, spotLog: [...state.spotLog, a].slice(-4000) };
}

/** After a spot block, schedule each pattern's recognition card once. */
export function scheduleSpotBlock(state: LearnerState, answers: SpotAnswer[], now: Date): LearnerState {
  const byPattern = new Map<PatternId, { c: number; t: number }>();
  for (const a of answers) {
    const s = byPattern.get(a.pattern) ?? { c: 0, t: 0 };
    s.t += 1;
    s.c += a.chosen === a.pattern ? 1 : 0;
    byPattern.set(a.pattern, s);
  }
  let cards = state.cards;
  for (const [p, s] of byPattern) cards = review(cards, `spot:${p}`, gradeSpot(s.c, s.t), now);
  return { ...state, cards };
}

// ------------------------------------------------------------------ coding attempts

export function applyAttempt(state: LearnerState, att: AttemptRecord, now: Date): LearnerState {
  const at = now.toISOString();
  let skills = state.skills;
  const s1 = { ...state, skills };
  // Implementation skill: solved with at most one nudge counts as success.
  skills = bump(s1, `implement:${att.pattern}`, att.solved && att.hintsUsed <= 1, at);
  // The plan step is also a recognition observation.
  if (att.declaredPattern) {
    skills = bump({ ...state, skills }, `recognize:${att.pattern}`, att.declaredPattern === att.pattern, at);
  }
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
    const pf = pickPitfall(att.problemId, att.mistake);
    if (pf && !warmups.some((w) => w.refId === pf.id)) {
      warmups = [
        ...warmups,
        { id: `w-${att.id}`, kind: "pitfall", refId: pf.id, reason: `From ${problemById[att.problemId].title}: ${att.mistake.replace("_", " ")}`, createdAt: at, tries: 0 },
      ];
    }
  }
  return { ...state, skills, cards, warmups: warmups.slice(-12), attempts: [...state.attempts, att].slice(-1000) };
}

/** Best warm-up question for a mistake: same problem, then its siblings, then same pattern, then anywhere. */
export function pickPitfall(problemId: string, mistake: MistakeType): Pitfall | null {
  const p = problemById[problemId];
  const tiers: Pitfall[][] = [
    p.pitfalls,
    familyMembers(p.family).flatMap((s) => s.pitfalls),
    practiceProblems.filter((q) => q.pattern === p.pattern).flatMap((q) => q.pitfalls),
    practiceProblems.flatMap((q) => q.pitfalls),
  ];
  for (const tier of tiers) {
    const hit = tier.find((pf) => pf.mistake === mistake);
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

export function resolveWarmup(state: LearnerState, warmupId: string, correct: boolean, now: Date): LearnerState {
  const w = state.warmups.find((x) => x.id === warmupId);
  if (!w) return state;
  let warmups = state.warmups.filter((x) => x.id !== warmupId);
  if (!correct && w.tries < 1) {
    // Missed it again: bring it back once more, at the back of the queue.
    warmups = [...warmups, { ...w, tries: w.tries + 1, createdAt: now.toISOString() }];
  }
  return { ...state, warmups };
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
