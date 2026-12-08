/**
 * Merging two copies of a learner's progress (this browser and the account's
 * saved copy, or two devices). Pure and order-independent where it can be:
 *
 *  - logs (attempts, thinking-path steps, check-ins, daily results) are unions
 *  - per-day activity takes the larger minutes and any "session done"
 *  - skills keep the estimate backed by more observations; review cards keep
 *    the most recently reviewed copy
 *  - the baseline and final keep the earliest result, since each is taken once;
 *    the test-form order follows whichever copy has a baseline
 *  - warm-up answers and mistake-log retries are unions; notebook entries keep the
 *    most recently changed copy (a deletion is a change, so it spreads); "got it"
 *    marks keep the later time
 *  - small settings and the warm-up queue come from the more recently updated copy
 *  - if one copy was erased ("Erase progress") more recently than the other, only
 *    what the other copy did after that moment survives
 */
import type { SerializedCard } from "./scheduler";
import { createLearner, type AttemptRecord, type DayLog, type LearnerState, type NotebookEntry, type StepAnswer } from "./state";

const t = (iso?: string) => (iso ? new Date(iso).getTime() || 0 : 0);

function unionBy<T>(a: T[], b: T[], key: (x: T) => string, order: (x: T) => number, cap: number): T[] {
  const seen = new Map<string, T>();
  for (const x of [...a, ...b]) if (!seen.has(key(x))) seen.set(key(x), x);
  return [...seen.values()].sort((x, y) => order(x) - order(y)).slice(-cap);
}

const stepKey = (s: StepAnswer) => `${s.problemId}|${s.step}|${s.at}|${s.context}`;
const attemptKey = (a: AttemptRecord) => a.id;

function mergeDays(a: Record<string, DayLog>, b: Record<string, DayLog>): Record<string, DayLog> {
  const out: Record<string, DayLog> = { ...a };
  for (const [day, y] of Object.entries(b)) {
    const x = out[day];
    if (!x) {
      out[day] = y;
      continue;
    }
    const fullDone = (x.sessionDone && !x.busyDay) || (y.sessionDone && !y.busyDay);
    const sessionDone = x.sessionDone || y.sessionDone;
    out[day] = {
      activeMs: Math.max(x.activeMs, y.activeMs),
      sessionDone,
      busyDay: sessionDone && !fullDone,
      ...(x.repaired || y.repaired ? { repaired: true } : {}),
    };
  }
  return out;
}

function mergeSkills(a: LearnerState["skills"], b: LearnerState["skills"]): LearnerState["skills"] {
  const out = { ...a };
  for (const [id, y] of Object.entries(b) as [keyof typeof b, NonNullable<(typeof b)[keyof typeof b]>][]) {
    const x = out[id];
    if (!x || y.n > x.n || (y.n === x.n && t(y.lastAt) > t(x.lastAt))) out[id] = y;
  }
  return out;
}

function lastReview(c: SerializedCard): number {
  return t(typeof c.last_review === "string" ? c.last_review : undefined) || Number(c.reps ?? 0);
}

function mergeCards(a: Record<string, SerializedCard>, b: Record<string, SerializedCard>): Record<string, SerializedCard> {
  const out = { ...a };
  for (const [k, y] of Object.entries(b)) {
    const x = out[k];
    if (!x || lastReview(y) > lastReview(x)) out[k] = y;
  }
  return out;
}

function mergeNotebook(a: NotebookEntry[], b: NotebookEntry[]): NotebookEntry[] {
  const out = new Map<string, NotebookEntry>();
  for (const e of [...a, ...b]) {
    const x = out.get(e.id);
    if (!x || e.updatedAt > x.updatedAt) out.set(e.id, e);
  }
  return [...out.values()].sort((x, y) => (x.savedAt < y.savedAt ? -1 : x.savedAt > y.savedAt ? 1 : 0)).slice(-1000);
}

function mergeCleared(a: Record<string, string>, b: Record<string, string>): Record<string, string> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!out[k] || v > out[k]) out[k] = v;
  return out;
}

function earliest<T extends { date: string }>(x?: T, y?: T): T | undefined {
  if (!x) return y;
  if (!y) return x;
  return y.date < x.date ? y : x;
}

/** What a copy did after `resetAt` (logs only; estimates from before can't be separated, so they go). */
function after(s: LearnerState, resetAt: string): LearnerState {
  const day = resetAt.slice(0, 10);
  const fresh = createLearner(new Date(s.createdAt), "trimmed");
  return {
    ...fresh,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
    resetAt,
    program: { formOrder: s.program.formOrder },
    attempts: s.attempts.filter((x) => x.endedAt > resetAt),
    pathLog: s.pathLog.filter((x) => x.at > resetAt),
    checkins: s.checkins.filter((x) => x.date > day),
    daily: Object.fromEntries(Object.entries(s.daily).filter(([d]) => d > day)),
    days: Object.fromEntries(Object.entries(s.days).filter(([d]) => d > day)),
    warmupLog: s.warmupLog.filter((x) => x.at > resetAt),
    reviewLog: s.reviewLog.filter((x) => x.at > resetAt),
    notebook: s.notebook.filter((x) => x.updatedAt > resetAt),
    cleared: Object.fromEntries(Object.entries(s.cleared).filter(([, at]) => at > resetAt)),
    settings: s.settings,
  };
}

export function mergeLearners(x: LearnerState, y: LearnerState): LearnerState {
  const rx = x.resetAt ?? "";
  const ry = y.resetAt ?? "";
  const a = ry > rx ? after(x, ry) : x;
  const b = rx > ry ? after(y, rx) : y;

  // "newer" wins for small, overwrite-style fields; a copy with no practice at all
  // (a fresh browser) never wins over one with practice.
  const ea = isEmptyLearner(a);
  const eb = isEmptyLearner(b);
  const aWins = ea !== eb ? eb : t(a.updatedAt) >= t(b.updatedAt);
  const [older, newer] = aWins ? [b, a] : [a, b];

  const baseline = earliest(a.program.baseline, b.program.baseline);
  const baselineOwner = baseline && (baseline === a.program.baseline ? a : b);
  const startedOn = [a.program.startedOn, b.program.startedOn].filter(Boolean).sort()[0];
  const final = earliest(a.program.final, b.program.final);
  const adjustedBaseline = newer.program.adjustedBaseline ?? older.program.adjustedBaseline;

  const daily = { ...older.daily, ...newer.daily };
  // A day played on both devices keeps the first result (the one most likely shared).
  for (const [day, r] of Object.entries(older.daily)) if (newer.daily[day]) daily[day] = r;

  return {
    ...newer,
    v: 2,
    createdAt: a.createdAt < b.createdAt ? a.createdAt : b.createdAt,
    ...(rx || ry ? { resetAt: rx > ry ? rx : ry } : {}),
    updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop(),
    profile: {
      ...older.profile,
      ...newer.profile,
      onboarded: !!(a.profile.onboarded || b.profile.onboarded) || undefined,
      walkthroughDone: !!(a.profile.walkthroughDone || b.profile.walkthroughDone) || undefined,
    },
    program: {
      formOrder: (baselineOwner ?? older).program.formOrder,
      ...(startedOn ? { startedOn } : {}),
      ...(baseline ? { baseline } : {}),
      ...(final ? { final } : {}),
      ...(adjustedBaseline ? { adjustedBaseline } : {}),
    },
    skills: mergeSkills(a.skills, b.skills),
    cards: mergeCards(a.cards, b.cards),
    attempts: unionBy(a.attempts, b.attempts, attemptKey, (x) => t(x.endedAt), 1000),
    pathLog: unionBy(a.pathLog, b.pathLog, stepKey, (x) => t(x.at), 6000),
    warmups: newer.warmups,
    days: mergeDays(a.days, b.days),
    repairsUsed: Math.max(a.repairsUsed, b.repairsUsed),
    checkins: unionBy(a.checkins, b.checkins, (c) => `${c.date}|${c.score}|${c.problemId ?? ""}`, (c) => t(c.date), 500),
    daily,
    warmupLog: unionBy(a.warmupLog, b.warmupLog, (x) => `${x.refId}|${x.at}`, (x) => t(x.at), 2000),
    reviewLog: unionBy(a.reviewLog, b.reviewLog, (x) => `${x.key}|${x.at}`, (x) => t(x.at), 2000),
    notebook: mergeNotebook(a.notebook, b.notebook),
    cleared: mergeCleared(a.cleared, b.cleared),
    settings: newer.settings,
  };
}

/** True if a state holds no practice at all (a fresh browser), so it can simply adopt the other copy. */
export function isEmptyLearner(s: LearnerState): boolean {
  return (
    !s.program.baseline &&
    s.attempts.length === 0 &&
    s.pathLog.length === 0 &&
    s.warmupLog.length === 0 &&
    s.reviewLog.length === 0 &&
    s.notebook.length === 0 &&
    Object.keys(s.days).length === 0 &&
    Object.keys(s.daily).length === 0
  );
}
