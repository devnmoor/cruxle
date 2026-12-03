import { describe, expect, it } from "vitest";
import { bank, practiceProblems, problemById, PATTERN_IDS } from "@/lib/bank";
import { activeDelta } from "@/lib/engine/activity";
import { band, initial, PARAMS, update } from "@/lib/engine/bkt";
import { dailyItems, dailyNumber, dailyStats, shareText } from "@/lib/engine/daily";
import { scoreInsight } from "@/lib/engine/debrief";
import { autoDiagnose, diagnose, type AttemptSignals } from "@/lib/engine/diagnosis";
import { GUARANTEE, guaranteeStatus, maybeAdjustBaseline, repairDay, currentStreak } from "@/lib/engine/guarantee";
import { buildSessionPlan, chooseProblem, cruxQuestion, pSolve } from "@/lib/engine/planner";
import { addDays, daysBetween } from "@/lib/engine/rng";
import { assessmentResult, readiness, unseenProblemScore } from "@/lib/engine/scoring";
import { applyAttempt, applyDebrief, applySpotAnswer, createLearner, resolveWarmup, type AttemptRecord, type LearnerState } from "@/lib/engine/state";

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
    declaredPattern: "two_pointers",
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
  it("never ships held-out solutions to the client", () => {
    for (const p of bank.problems.filter((q) => q.pool === "assessment")) {
      expect(p.solution).toBeNull();
      for (const t of p.tests) expect(t.expected).toBeUndefined();
    }
  });
  it("forms only reference held-out content", () => {
    for (const form of Object.values(bank.forms)) {
      for (const id of form.problems) expect(problemById[id].pool).toBe("assessment");
    }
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
    declaredPattern: "sliding_window",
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
  it("tags wrong pattern when the plan named another approach", () => {
    const d = autoDiagnose({ ...base, declaredPattern: "hash_map", lastOutcomes: [{ cat: "basic", status: "wrong" }] });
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
  it("builds a full session with warm-up, interleaved spot items and a problem", () => {
    const s = createLearner(NOW, "seed");
    const plan = buildSessionPlan(s, NOW);
    expect(plan.warmup.length).toBeGreaterThan(0);
    expect(plan.spot.length).toBe(8);
    for (let i = 1; i < plan.spot.length; i++) {
      const a = bank.spot.find((x) => x.id === plan.spot[i - 1])!;
      const b = bank.spot.find((x) => x.id === plan.spot[i])!;
      expect(a.pattern).not.toBe(b.pattern);
    }
    expect(new Set(plan.spot.map((id) => bank.spot.find((x) => x.id === id)!.pattern)).size).toBeGreaterThanOrEqual(5);
    expect(plan.spot.every((id) => !id.startsWith("as-"))).toBe(true);
    expect(plan.problem).not.toBeNull();
    expect(problemById[plan.problem!.problemId].pool).toBe("practice");
  });
  it("busy-day sessions skip coding", () => {
    const plan = buildSessionPlan(createLearner(NOW, "x"), NOW, "busy");
    expect(plan.problem).toBeNull();
    expect(plan.spot.length).toBe(6);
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
    const spot = Array.from({ length: 4 }, () => ({ patternCorrect: true, clueCorrect: true }));
    expect(unseenProblemScore(probs, spot)).toBe(100);
    expect(unseenProblemScore(probs.map((p) => ({ ...p, solved: false, passed: 0 })), spot.map(() => ({ patternCorrect: false, clueCorrect: false })))).toBe(0);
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
      program: { ...s.program, startedOn: start, baseline: assessmentResult("A", start, [{ id: "p", solved: false, passed: 1, total: 5 }], [{ patternCorrect: true, clueCorrect: false }]) },
    };
  }
  function practiced(s: LearnerState, days: number, minutes = 22): LearnerState {
    const out = { ...s, days: { ...s.days } };
    for (let i = 0; i < days; i++) out.days[addDays(start, i)] = { activeMs: minutes * 60000, sessionDone: true, busyDay: false };
    return out;
  }
  it("unlocks the final only after 42 qualifying days", () => {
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
  it("is the same for everyone and uses 5 different patterns", () => {
    const a = dailyItems("2026-12-02").map((x) => x.id);
    const b = dailyItems("2026-12-02").map((x) => x.id);
    expect(a).toEqual(b);
    expect(new Set(dailyItems("2026-12-02").map((x) => x.pattern)).size).toBe(5);
    expect(a.every((id) => !id.startsWith("as-"))).toBe(true);
    expect(dailyItems("2026-12-03").map((x) => x.id)).not.toEqual(a);
  });
  it("numbers puzzles from the epoch and formats a share grid", () => {
    expect(dailyNumber("2026-12-01")).toBe(1);
    const text = shareText("2026-12-02", [
      { pattern: "heap", chosen: "heap", clueCorrect: true },
      { pattern: "dp_1d", chosen: "dp_1d", clueCorrect: false },
      { pattern: "bfs_dfs", chosen: "heap", clueCorrect: false },
    ], 102000, "cruxle.app/daily");
    expect(text).toBe("Cruxle #2 · 2/3 · 1:42\n🟩🟨⬛\ncruxle.app/daily");
  });
  it("tracks streaks across consecutive days", () => {
    const r = (s: number) => ({ answers: Array.from({ length: 5 }, (_, i) => ({ pattern: "heap" as const, chosen: i < s ? ("heap" as const) : ("dp_1d" as const), clueCorrect: true })) });
    const stats = dailyStats({ "2026-12-01": r(5), "2026-12-02": r(3), "2026-12-04": r(4) }, "2026-12-04");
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
  it("records spot answers into recognition skill", () => {
    let s = createLearner(NOW, "s");
    s = applySpotAnswer(s, { itemId: "sp-heap-1", pattern: "heap", chosen: "heap", clueCorrect: true, ms: 4000, at: NOW.toISOString(), context: "session", timerOn: true });
    expect(s.skills["recognize:heap"]!.pL).toBeGreaterThan(PARAMS.recognize.pInit);
  });
});
