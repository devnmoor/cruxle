import { describe, expect, it } from "vitest";
import { bank, practiceProblems, problemById, PATTERN_IDS } from "@/lib/bank";
import { activeDelta } from "@/lib/engine/activity";
import { band, initial, PARAMS, update } from "@/lib/engine/bkt";
import { dailyNumber, dailyProblem, dailyStats, resultCode, shareText } from "@/lib/engine/daily";
import { scoreInsight } from "@/lib/engine/debrief";
import { autoDiagnose, diagnose, type AttemptSignals } from "@/lib/engine/diagnosis";
import { GUARANTEE, guaranteeStatus, maybeAdjustBaseline, repairDay, currentStreak } from "@/lib/engine/guarantee";
import { buildSessionPlan, chooseProblem, cruxQuestion, pSolve, scaffoldLevel } from "@/lib/engine/planner";
import { addDays, daysBetween } from "@/lib/engine/rng";
import { assessmentResult, readiness, unseenProblemScore } from "@/lib/engine/scoring";
import { applyAttempt, applyDebrief, applyStepAnswer, createLearner, migrate, resolveWarmup, type AttemptRecord, type LearnerState } from "@/lib/engine/state";
import { segmentTerms } from "@/lib/glossary";

const NOW = new Date("2026-12-02T15:00:00");

function attempt(overrides: Partial<AttemptRecord> = {}): AttemptRecord {
  const p = problemById["tp-pair-a"];
  return {
    id: `a-${Math.random()}`,
    problemId: p.id,
    family: p.family,
    pattern: p.pattern,
    context: "session",
    startedAt: NOW.toISOString(),
    endedAt: NOW.toISOString(),
    toolVerdict: "best",
    plan: "",
    hintsUsed: 0,
    runs: 2,
    submissions: 1,
    solved: true,
    testsPassed: 10,
    testsTotal: 10,
    mistake: null,
    mistakeSource: "none",
    reasons: [],
    timerOn: true,
    ms: 300000,
    ...overrides,
  };
}

describe("bank", () => {
  it("has every pattern with practice problems and siblings", () => {
    for (const p of PATTERN_IDS) {
      const ps = practiceProblems.filter((q) => q.pattern === p);
      expect(ps.length).toBeGreaterThanOrEqual(6);
      const families = new Set(ps.map((q) => q.family));
      for (const f of families) expect(ps.filter((q) => q.family === f).length).toBeGreaterThanOrEqual(2);
    }
  });
  it("ships no held-out content to the client at all", () => {
    expect(bank.problems.every((q) => q.pool === "practice")).toBe(true);
    expect("forms" in bank).toBe(false);
    expect("spot" in bank).toBe(false);
  });
  it("gives every practice problem a 4-step thinking path with several correct tools", () => {
    for (const p of practiceProblems) {
      expect(p.path!.steps.map((s) => s.kind)).toEqual(["brute", "budget", "bottleneck", "tool"]);
      for (const st of p.path!.steps) {
        expect(st.options.some((o) => o.ok)).toBe(true);
        expect(st.options.some((o) => !o.ok)).toBe(true);
        expect(st.options.every((o) => o.fb.length > 0)).toBe(true);
      }
      expect(p.path!.steps[1].options.filter((o) => o.ok)).toHaveLength(1); // budget has exactly one answer
    }
    const multi = practiceProblems.filter((p) => p.path!.steps[3].options.filter((o) => o.ok).length >= 2);
    expect(multi.length).toBeGreaterThanOrEqual(40);
  });
});

describe("glossary", () => {
  it("links terms in text, once each, without matching inside words", () => {
    const segs = segmentTerms("Use a hash map, then another hash map; a paragraph is not a graph.");
    const linked = segs.filter((s) => s.term).map((s) => s.term!.id);
    expect(linked).toEqual(["hash-map", "graph"]);
    expect(segs.map((s) => s.text).join("")).toBe("Use a hash map, then another hash map; a paragraph is not a graph.");
  });
  it("finds Big-O labels and multi-word techniques", () => {
    const ids = segmentTerms("Sort, then binary search: O(n log n) beats O(n²).").filter((s) => s.term).map((s) => s.term!.id);
    expect(ids).toEqual(expect.arrayContaining(["binary-search", "o-n-log-n", "o-n2"]));
  });
});

describe("BKT", () => {
  it("moves up on correct and down on incorrect answers", () => {
    const s0 = initial("recognize:heap");
    const up = update(s0, true, PARAMS.recognize);
    const down = update(s0, false, PARAMS.recognize);
    expect(up.pL).toBeGreaterThan(s0.pL);
    expect(down.pL).toBeLessThan(up.pL);
  });
  it("converges toward mastery with repeated success", () => {
    let s = initial("implement:dp_1d");
    for (let i = 0; i < 12; i++) s = update(s, true, PARAMS.implement);
    expect(band(s.pL)).toBe("mastered");
  });
});

describe("diagnosis", () => {
  const base: AttemptSignals = {
    pattern: "sliding_window",
    toolVerdict: "best",
    solved: false,
    hintsUsed: 0,
    codeChanged: true,
    everRan: true,
    onlySyntaxErrors: false,
    lastOutcomes: [],
  };
  it("tags too slow when only large tests fail", () => {
    const d = autoDiagnose({ ...base, lastOutcomes: [{ cat: "basic", status: "passed" }, { cat: "large", status: "timeout" }] });
    expect(d.mistake).toBe("too_slow");
  });
  it("tags boundary bugs when only edge cases fail", () => {
    const d = autoDiagnose({ ...base, lastOutcomes: [{ cat: "basic", status: "passed" }, { cat: "edge", status: "wrong" }] });
    expect(d.mistake).toBe("boundary");
  });
  it("tags misread when a constraint test fails", () => {
    const d = autoDiagnose({ ...base, lastOutcomes: [{ cat: "basic", status: "passed" }, { cat: "constraint", status: "wrong" }] });
    expect(d.mistake).toBe("misread");
  });
  it("tags wrong pattern when the approach picked before coding can't work", () => {
    const d = autoDiagnose({ ...base, toolVerdict: "no", lastOutcomes: [{ cat: "basic", status: "wrong" }] });
    expect(d.mistake).toBe("wrong_pattern");
  });
  it("tags couldn't start when code never ran", () => {
    expect(autoDiagnose({ ...base, everRan: false }).mistake).toBe("couldnt_start");
  });
  it("tags wrong details when basics fail with the right pattern", () => {
    expect(autoDiagnose({ ...base, lastOutcomes: [{ cat: "basic", status: "wrong" }] }).mistake).toBe("wrong_details");
  });
  it("lets the learner override with a self-report", () => {
    const d = diagnose({ ...base, lastOutcomes: [{ cat: "basic", status: "wrong" }], selfReport: "misread" });
    expect(d).toMatchObject({ mistake: "misread", source: "self" });
  });
});

describe("learner state", () => {
  it("queues a warm-up from a mistake and clears it when answered", () => {
    let s = createLearner(NOW, "seed");
    s = applyAttempt(s, attempt({ solved: false, mistake: "boundary", mistakeSource: "auto" }), NOW);
    expect(s.warmups.length).toBe(1);
    const pf = bank.problems.flatMap((p) => p.pitfalls).find((x) => x.id === s.warmups[0].refId)!;
    expect(pf.mistake).toBe("boundary");
    s = resolveWarmup(s, s.warmups[0].id, true, NOW);
    expect(s.warmups.length).toBe(0);
  });
  it("queues a crux warm-up when the debrief misses the idea", () => {
    let s = createLearner(NOW, "seed");
    const a = attempt();
    s = applyAttempt(s, a, NOW);
    s = applyDebrief(s, a.id, "idk", 0.1, NOW);
    expect(s.warmups.some((w) => w.kind === "crux")).toBe(true);
  });
  it("schedules a family for review so a sibling comes back", () => {
    let s = createLearner(NOW, "seed");
    s = applyAttempt(s, attempt({ solved: false, mistake: "wrong_details" }), NOW);
    expect(s.cards["family:tp-pair"]).toBeDefined();
    const later = new Date(NOW.getTime() + 2 * 86400000);
    const pick = chooseProblem(s, later)!;
    expect(pick.reason).toBe("review");
    expect(pick.problemId).toBe("tp-pair-b"); // the unseen sibling, not the same problem
  });
});

describe("planner", () => {
  it("builds a full session: warm-up, two quick paths on other patterns, and a problem", () => {
    const s = createLearner(NOW, "seed");
    const plan = buildSessionPlan(s, NOW);
    expect(plan.warmup.length).toBeGreaterThan(0);
    expect(plan.quick).toHaveLength(2);
    const pats = plan.quick.map((id) => problemById[id].pattern);
    expect(new Set(pats).size).toBe(2);
    expect(plan.problem).not.toBeNull();
    expect(plan.quick).not.toContain(plan.problem!.problemId);
    expect(pats).not.toContain(problemById[plan.problem!.problemId].pattern);
  });
  it("fades scaffolding as a pattern is mastered", () => {
    let s = createLearner(NOW, "seed");
    expect(scaffoldLevel(s, "heap")).toBe(0);
    s = { ...s, skills: { ...s.skills, "recognize:heap": { pL: 0.7, n: 4, correct: 3 } } };
    expect(scaffoldLevel(s, "heap")).toBe(1);
    s = { ...s, skills: { ...s.skills, "recognize:heap": { pL: 0.9, n: 8, correct: 7 }, "implement:heap": { pL: 0.7, n: 3, correct: 2 } } };
    expect(scaffoldLevel(s, "heap")).toBe(2);
  });
  it("busy-day sessions skip coding", () => {
    const plan = buildSessionPlan(createLearner(NOW, "x"), NOW, "busy");
    expect(plan.problem).toBeNull();
    expect(plan.quick).toHaveLength(3);
  });
  it("targets about a 70% solve chance for a matched learner", () => {
    let s: LearnerState = createLearner(NOW, "seed");
    // Give the learner moderate mastery everywhere.
    for (const p of PATTERN_IDS) {
      s = { ...s, skills: { ...s.skills, [`implement:${p}`]: { pL: 0.5, n: 5, correct: 3 }, [`recognize:${p}`]: { pL: 0.6, n: 5, correct: 3 } } };
    }
    const pick = chooseProblem(s, NOW)!;
    expect(Math.abs(pick.pSolve - 0.7)).toBeLessThan(0.15);
  });
  it("gives harder problems a lower solve chance", () => {
    const s = createLearner(NOW, "seed");
    expect(pSolve(s, problemById["sw-fixed-a"])).toBeGreaterThan(pSolve(s, problemById["tp-triples-a"]));
  });
  it("makes crux questions with the right answer present", () => {
    const q = cruxQuestion("bs-answer-a", "s");
    expect(q.options[q.answer]).toBe(problemById["bs-answer-a"].crux);
    expect(q.options.length).toBe(4);
  });
});

describe("scoring", () => {
  it("scores a perfect assessment 100 and an empty one 0", () => {
    const probs = [{ id: "x", solved: true, passed: 5, total: 5 }, { id: "y", solved: true, passed: 5, total: 5 }];
    const spot = Array.from({ length: 4 }, () => ({ budgetCorrect: true, toolCorrect: true }));
    expect(unseenProblemScore(probs, spot)).toBe(100);
    expect(unseenProblemScore(probs.map((p) => ({ ...p, solved: false, passed: 0 })), spot.map(() => ({ budgetCorrect: false, toolCorrect: false })))).toBe(0);
  });
  it("gives partial credit but much less than a solve", () => {
    const partial = unseenProblemScore([{ id: "x", solved: false, passed: 4, total: 5 }], []);
    expect(partial).toBeGreaterThan(0);
    expect(partial).toBeLessThan(40);
  });
  it("caps readiness without unseen-problem evidence", () => {
    let s = createLearner(NOW, "x");
    for (const p of PATTERN_IDS) s = { ...s, skills: { ...s.skills, [`implement:${p}`]: { pL: 0.99, n: 9, correct: 9 }, [`recognize:${p}`]: { pL: 0.99, n: 9, correct: 9 } } };
    expect(readiness(s).score).toBeLessThanOrEqual(60);
  });
});

describe("guarantee", () => {
  const start = "2026-12-01";
  function enrolled(): LearnerState {
    const s = createLearner(NOW, "g");
    return {
      ...s,
      program: { ...s.program, startedOn: start, baseline: assessmentResult("A", start, [{ id: "p", solved: false, passed: 1, total: 5 }], [{ budgetCorrect: true, toolCorrect: false }]) },
    };
  }
  function practiced(s: LearnerState, days: number, minutes = 22): LearnerState {
    const out = { ...s, days: { ...s.days } };
    for (let i = 0; i < days; i++) out.days[addDays(start, i)] = { activeMs: minutes * 60000, sessionDone: true, busyDay: false };
    return out;
  }
  it("opens the final on day 42 even with missed days, while no guarantee depends on them", () => {
    expect(GUARANTEE.offered).toBe(false);
    const st = guaranteeStatus(practiced(enrolled(), 10), addDays(start, 41));
    expect(st.missedDays).toBeGreaterThan(0);
    expect(st.finalUnlocked).toBe(true);
  });
  it("unlocks the final only on day 42", () => {
    const s = practiced(enrolled(), 41);
    expect(guaranteeStatus(s, addDays(start, 40)).finalUnlocked).toBe(false);
    const s2 = practiced(enrolled(), 42);
    const st = guaranteeStatus(s2, addDays(start, 41));
    expect(st.finalUnlocked).toBe(true);
    expect(st.qualifiedDays).toBe(42);
  });
  it("counts a missed day unless it's repaired, with a repair limit", () => {
    let s = practiced(enrolled(), 10);
    delete s.days[addDays(start, 3)];
    expect(guaranteeStatus(s, addDays(start, 9)).missedDays).toBe(1);
    s = repairDay(s, addDays(start, 3), addDays(start, 9));
    expect(guaranteeStatus(s, addDays(start, 9)).missedDays).toBe(0);
    expect(guaranteeStatus(s, addDays(start, 9)).repairsLeft).toBe(GUARANTEE.maxRepairs - 1);
  });
  it("lets one 10-minute busy day per week count", () => {
    let s = practiced(enrolled(), 7);
    s.days[addDays(start, 2)] = { activeMs: 11 * 60000, sessionDone: true, busyDay: true };
    s.days[addDays(start, 4)] = { activeMs: 11 * 60000, sessionDone: true, busyDay: true };
    const st = guaranteeStatus(s, addDays(start, 6));
    expect(st.dayStatuses[2].status).toBe("busy");
    expect(st.dayStatuses[4].status).toBe("missed");
  });
  it("replaces a sandbagged baseline with a much better week-1 check-in", () => {
    const s = enrolled();
    const adjusted = maybeAdjustBaseline(s, s.program.baseline!.score + 30, addDays(start, 7));
    expect(adjusted.program.adjustedBaseline?.score).toBe(s.program.baseline!.score + 30);
    const notAdjusted = maybeAdjustBaseline(s, s.program.baseline!.score + 5, addDays(start, 7));
    expect(notAdjusted.program.adjustedBaseline).toBeUndefined();
  });
  it("decides the outcome against the effective baseline", () => {
    const s = practiced(enrolled(), 42);
    const better = { ...s, program: { ...s.program, final: { ...s.program.baseline!, score: s.program.baseline!.score + 20, date: addDays(start, 41) } } };
    expect(guaranteeStatus(better, addDays(start, 41)).outcome).toBe("improved");
    const same = { ...s, program: { ...s.program, final: { ...s.program.baseline!, date: addDays(start, 41) } } };
    expect(guaranteeStatus(same, addDays(start, 41)).outcome).toBe("refund_eligible");
  });
  it("counts streaks of finished sessions", () => {
    const s = practiced(enrolled(), 5);
    expect(currentStreak(s, addDays(start, 4))).toBe(5);
    expect(currentStreak(s, addDays(start, 5))).toBe(5); // today not done yet
    expect(currentStreak(s, addDays(start, 7))).toBe(0);
  });
});

describe("daily crux", () => {
  it("is one problem's path, the same for everyone, cycling before repeating", () => {
    expect(dailyProblem("2026-12-02").id).toBe(dailyProblem("2026-12-02").id);
    const firstCycle = Array.from({ length: practiceProblems.length }, (_, i) => dailyProblem(addDays("2026-12-01", i)).id);
    expect(new Set(firstCycle).size).toBe(practiceProblems.length);
  });
  it("numbers puzzles from the epoch and formats a share grid from tries", () => {
    expect(dailyNumber("2026-12-01")).toBe(1);
    const answers = [{ tries: 1 }, { tries: 2 }, { tries: 4 }, { tries: 1 }];
    expect(shareText("2026-12-02", answers, 102000, "cruxle.app/daily")).toBe("Cruxle #2 · 2/4 · 1:42\n🟩🟨⬛🟩\ncruxle.app/daily");
    expect(resultCode(2, answers, 102000)).toBe("2-GYBG-102");
  });
  it("tracks streaks across consecutive days", () => {
    const r = (first: number) => ({ answers: Array.from({ length: 4 }, (_, i) => ({ tries: i < first ? 1 : 2 })) });
    const stats = dailyStats({ "2026-12-01": r(4), "2026-12-02": r(3), "2026-12-04": r(2) }, "2026-12-04");
    expect(stats).toMatchObject({ played: 3, streak: 1, maxStreak: 2, perfect: 1 });
    expect(stats.distribution[3]).toBe(1);
  });
});

describe("debrief fallback", () => {
  it("recognizes the crux of the sorted pair problem", () => {
    const good = scoreInsight(problemById["tp-pair-a"], "Since it's sorted, if the sum is too small move the left pointer right, too big move the right pointer left");
    const bad = scoreInsight(problemById["tp-pair-a"], "I used a loop");
    expect(good.verdict).toBe("nailed");
    expect(bad.verdict).toBe("missed");
  });
});

describe("activity", () => {
  it("only counts visible, recently active time, in capped ticks", () => {
    expect(activeDelta(10_000, 5_000, 9_000, true)).toBe(5_000);
    expect(activeDelta(10_000, 5_000, 9_000, false)).toBe(0);
    expect(activeDelta(200_000, 190_000, 100_000, true)).toBe(0);
    expect(activeDelta(100_000, 0, 99_000, true)).toBe(15_000);
  });
});

describe("dates", () => {
  it("handles month boundaries", () => {
    expect(daysBetween("2026-11-30", "2026-12-02")).toBe(2);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });
  it("records tool steps into recognition and other steps into habits", () => {
    let s = createLearner(NOW, "s");
    const base = { problemId: "heap-kth-a", pattern: "heap" as const, firstPick: 0, ms: 4000, at: NOW.toISOString(), context: "session" as const, timerOn: true };
    s = applyStepAnswer(s, { ...base, step: "tool", tries: 1 });
    s = applyStepAnswer(s, { ...base, step: "budget", tries: 3 });
    expect(s.skills["recognize:heap"]!.pL).toBeGreaterThan(PARAMS.recognize.pInit);
    expect(s.skills["step:budget"]!.pL).toBeLessThan(PARAMS.step.pInit);
    expect(s.pathLog).toHaveLength(2);
  });
  it("migrates v1 progress without losing attempts", () => {
    const v1 = { ...createLearner(NOW, "m"), v: 1, spotLog: [{}], attempts: [{ ...attempt(), declaredPattern: "heap" }] };
    const m = migrate(v1)!;
    expect(m.v).toBe(2);
    expect(m.attempts).toHaveLength(1);
    expect(m.pathLog).toEqual([]);
    expect("spotLog" in m).toBe(false);
  });
});
