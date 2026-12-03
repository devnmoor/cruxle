import { describe, expect, it } from "vitest";
import { problemById } from "@/lib/bank";
import { isEmptyLearner, mergeLearners } from "@/lib/engine/merge";
import { applyAttempt, applyStepAnswer, createLearner, stepAnswerFrom, type AssessmentResult, type AttemptRecord, type LearnerState } from "@/lib/engine/state";

const T0 = new Date("2026-12-01T15:00:00Z");
const p = problemById["tp-pair-a"];

function attempt(id: string, at: Date, solved = true): AttemptRecord {
  return {
    id,
    problemId: p.id,
    family: p.family,
    pattern: p.pattern,
    context: "session",
    startedAt: at.toISOString(),
    endedAt: at.toISOString(),
    toolVerdict: "best",
    plan: "",
    hintsUsed: 0,
    runs: 1,
    submissions: 1,
    solved,
    testsPassed: 10,
    testsTotal: 10,
    mistake: null,
    mistakeSource: "none",
    reasons: [],
    timerOn: true,
    ms: 1000,
  };
}

function baseline(date: string, score: number): AssessmentResult {
  return { form: "A", date, score, solved: 1, problems: [], itemsBudgetCorrect: 3, itemsToolCorrect: 3, itemsTotal: 6, receipt: `r-${date}` };
}

function device(seed: string, updatedAt: string): LearnerState {
  return { ...createLearner(T0, seed), updatedAt };
}

describe("mergeLearners", () => {
  it("unions attempts and thinking-path steps without duplicates", () => {
    let a = device("a", "2026-12-02T10:00:00Z");
    let b = device("b", "2026-12-02T11:00:00Z");
    const shared = attempt("shared", new Date("2026-12-01T16:00:00Z"));
    a = applyAttempt(a, shared, T0);
    b = applyAttempt(b, shared, T0);
    a = applyAttempt(a, attempt("only-a", new Date("2026-12-01T17:00:00Z")), T0);
    b = applyAttempt(b, attempt("only-b", new Date("2026-12-01T18:00:00Z")), T0);
    const step = stepAnswerFrom(p, { step: "budget", tries: 1, firstPick: 0, ms: 900 }, "daily", true);
    a = applyStepAnswer(a, step);
    b = applyStepAnswer(b, step);
    b = applyStepAnswer(b, { ...step, at: "2026-12-02T09:00:00Z" });

    const m = mergeLearners(a, b);
    expect(m.attempts.map((x) => x.id)).toEqual(["shared", "only-a", "only-b"]);
    expect(m.pathLog).toHaveLength(2);
  });

  it("is symmetric for logs and keeps the earliest baseline and its form order", () => {
    const a = { ...device("a", "2026-12-03T10:00:00Z"), program: { formOrder: ["B", "A"] as ["B", "A"], baseline: baseline("2026-12-01", 30), startedOn: "2026-12-01" } };
    const b = { ...device("b", "2026-12-04T10:00:00Z"), program: { formOrder: ["A", "B"] as ["A", "B"], baseline: baseline("2026-12-02", 55), startedOn: "2026-12-02" } };
    const ab = mergeLearners(a, b);
    const ba = mergeLearners(b, a);
    expect(ab.program.baseline?.score).toBe(30);
    expect(ab.program.formOrder).toEqual(["B", "A"]);
    expect(ab.program.startedOn).toBe("2026-12-01");
    expect(ba.program).toEqual(ab.program);
    expect(ab.createdAt).toBe(ba.createdAt);
  });

  it("keeps the larger activity per day and any finished session", () => {
    const a = { ...device("a", "2026-12-02T10:00:00Z"), days: { "2026-12-01": { activeMs: 900000, sessionDone: true, busyDay: true } } };
    const b = { ...device("b", "2026-12-02T11:00:00Z"), days: { "2026-12-01": { activeMs: 1300000, sessionDone: true, busyDay: false }, "2026-12-02": { activeMs: 60000, sessionDone: false, busyDay: false } } };
    const m = mergeLearners(a, b);
    expect(m.days["2026-12-01"]).toEqual({ activeMs: 1300000, sessionDone: true, busyDay: false });
    expect(m.days["2026-12-02"].activeMs).toBe(60000);
  });

  it("keeps the skill estimate backed by more observations", () => {
    const a = { ...device("a", "2026-12-02T10:00:00Z"), skills: { "recognize:heap": { pL: 0.9, n: 9, correct: 8 } } };
    const b = { ...device("b", "2026-12-02T11:00:00Z"), skills: { "recognize:heap": { pL: 0.3, n: 2, correct: 0 }, "step:budget": { pL: 0.7, n: 3, correct: 3 } } };
    const m = mergeLearners(a, b);
    expect(m.skills["recognize:heap"]?.n).toBe(9);
    expect(m.skills["step:budget"]?.n).toBe(3);
  });

  it("lets a fresh browser adopt the account's progress instead of overwriting it", () => {
    let saved = device("saved", "2026-12-01T10:00:00Z");
    saved = applyAttempt(saved, attempt("x", T0), T0);
    saved = { ...saved, settings: { timer: false }, warmups: [{ id: "w1", kind: "pitfall", refId: "pf", reason: "r", createdAt: T0.toISOString(), tries: 0 }] };
    // A brand-new browser that has only ticked its activity timer (so it looks "newer").
    const fresh = { ...device("fresh", "2026-12-05T10:00:00Z") };
    expect(isEmptyLearner(fresh)).toBe(true);
    const m = mergeLearners(fresh, saved);
    expect(m.settings.timer).toBe(false);
    expect(m.warmups).toHaveLength(1);
    expect(m.attempts).toHaveLength(1);
    expect(m.updatedAt).toBe("2026-12-05T10:00:00Z");
  });

  it("keeps the first Daily Crux result when a day was played on both devices", () => {
    const r = (ms: number) => ({ date: "2026-12-02", number: 2, problemId: p.id, answers: [{ step: "brute" as const, tries: 1 }], ms });
    const a = { ...device("a", "2026-12-02T10:00:00Z"), daily: { "2026-12-02": r(50000) } };
    const b = { ...device("b", "2026-12-02T12:00:00Z"), daily: { "2026-12-02": r(20000), "2026-12-03": { ...r(1000), date: "2026-12-03" } } };
    const m = mergeLearners(a, b);
    expect(m.daily["2026-12-02"].ms).toBe(50000);
    expect(Object.keys(m.daily)).toHaveLength(2);
  });
});
