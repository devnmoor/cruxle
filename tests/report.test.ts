import { describe, expect, it } from "vitest";
import { practiceProblems, type StepKind } from "@/lib/bank";
import { MIN_ANSWERS, mistakeReport } from "@/lib/engine/report";
import { createLearner, type AttemptRecord, type LearnerState, type StepAnswer } from "@/lib/engine/state";

const NOW = new Date("2027-01-13T15:00:00Z");
const ago = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString();
const withPath = practiceProblems.filter((p) => p.path);

function step(i: number, kind: StepKind, ok: boolean, daysAgo: number): StepAnswer {
  const p = withPath[i % withPath.length];
  return { problemId: p.id, pattern: p.pattern, step: kind, tries: ok ? 1 : 2, firstPick: 0, ms: 9000, at: ago(daysAgo), context: "session", timerOn: true };
}
function attempt(id: string, daysAgo: number): AttemptRecord {
  const p = withPath[0];
  return {
    id, problemId: p.id, family: p.family, pattern: p.pattern, context: "session", startedAt: ago(daysAgo), endedAt: ago(daysAgo), toolVerdict: "best", plan: "", hintsUsed: 0,
    runs: 1, submissions: 1, solved: false, testsPassed: 2, testsTotal: 9, mistake: "boundary", mistakeSource: "rules" as AttemptRecord["mistakeSource"], reasons: ["Only the empty input failed."], timerOn: true, ms: 1,
  };
}
const learner = (patch: Partial<LearnerState>): LearnerState => ({ ...createLearner(NOW, "x"), ...patch });

describe("Mistake Report", () => {
  it("waits for enough answers", () => {
    const r = mistakeReport(learner({ pathLog: [step(0, "budget", false, 1)] }), NOW);
    expect(r.ready).toBe(false);
    expect(r.trend).toBeNull();
  });
  it("puts a repeated mistake first, with the evidence", () => {
    const pathLog = Array.from({ length: MIN_ANSWERS }, (_, i) => step(i, i % 2 ? "budget" : "brute", i % 2 === 0, 1));
    const r = mistakeReport(learner({ pathLog, attempts: [attempt("a", 2), attempt("b", 1)] }), NOW);
    expect(r.ready).toBe(true);
    expect(r.findings[0]).toMatchObject({ id: "mistake", title: "Boundary bugs" });
    expect(r.findings[0].evidence).toContain("twice");
    expect(r.findings[0].evidence).toContain("Only the empty input failed.");
    expect(r.findings.find((f) => f.id === "step")?.title).toContain("budget");
    expect(r.answered).toBe(MIN_ANSWERS + 2);
    expect(r.redo.length).toBe(3);
  });
  it("only reads the last 7 days, and compares them with the 7 before", () => {
    const week = (d: number, wrong: number) => Array.from({ length: MIN_ANSWERS }, (_, i) => step(i, "budget", i >= wrong, d));
    const r = mistakeReport(learner({ pathLog: [...week(9, 6), ...week(2, 2)] }), NOW);
    expect(r.answered).toBe(MIN_ANSWERS);
    expect(r.trend).toEqual({ now: 2 / MIN_ANSWERS, before: 6 / MIN_ANSWERS });
  });
});
