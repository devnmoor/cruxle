import { describe, expect, it } from "vitest";
import walkJson from "@/content/walkthroughs.json";
import { practiceProblems, problemById, STEP_KINDS, type StepKind } from "@/lib/bank";
import { complexityIn, costMath, explain } from "@/lib/engine/explain";
import { mergeLearners } from "@/lib/engine/merge";
import { codeKey, cruxKey, mistakeLog, mistakeStats, parseKey, pitfallKey, stepKey, trapName } from "@/lib/engine/mistakes";
import {
  applyAttempt,
  applyReviewAnswer,
  applyStepAnswer,
  createLearner,
  inNotebook,
  migrate,
  removeFromNotebook,
  resolveWarmup,
  saveToNotebook,
  setCleared,
  setNotebookNote,
  stepAnswerFrom,
  type AttemptRecord,
  type Context,
  type LearnerState,
} from "@/lib/engine/state";
import { buildVideo, MAX_SECONDS } from "@/lib/engine/video";
import { fmtV, replay, speakable, type V, type Walkthrough } from "@/lib/walkthrough";

const walks = (walkJson as unknown as { walkthroughs: Record<string, Walkthrough> }).walkthroughs;
const T0 = new Date("2026-12-07T15:00:00Z");
const at = (min: number) => new Date(T0.getTime() + min * 60000);

function step(s: LearnerState, problemId: string, kind: StepKind, tries: number, when: Date, context: Context = "session", firstPick = 0): LearnerState {
  const p = problemById[problemId];
  const a = stepAnswerFrom(p, { step: kind, tries, firstPick, ms: 4000 }, context, true);
  return applyStepAnswer(s, { ...a, at: when.toISOString() });
}

function attempt(problemId: string, when: Date, solved: boolean, context: Context = "session"): AttemptRecord {
  const p = problemById[problemId];
  return {
    id: `att-${when.getTime()}`,
    problemId,
    family: p.family,
    pattern: p.pattern,
    context,
    startedAt: when.toISOString(),
    endedAt: when.toISOString(),
    toolVerdict: "best",
    plan: "",
    hintsUsed: 0,
    runs: 1,
    submissions: 1,
    solved,
    testsPassed: solved ? 8 : 5,
    testsTotal: 8,
    mistake: solved ? null : "boundary",
    mistakeSource: "auto",
    reasons: [],
    timerOn: true,
    ms: 1000,
  };
}

const wrongPick = (problemId: string, kind: StepKind) => problemById[problemId].path!.steps.find((s) => s.kind === kind)!.options.findIndex((o) => !o.ok);

describe("question keys", () => {
  it("round-trips every kind of question", () => {
    expect(parseKey(stepKey("tp-pair-a", "bottleneck"))).toMatchObject({ kind: "step", problemId: "tp-pair-a", step: "bottleneck" });
    expect(parseKey(codeKey("sw-short-a"))).toMatchObject({ kind: "code", problemId: "sw-short-a" });
    expect(parseKey(cruxKey("heap-kth-a"))).toMatchObject({ kind: "crux", problemId: "heap-kth-a" });
    const pf = problemById["tp-pair-a"].pitfalls[0].id;
    expect(parseKey(pitfallKey(pf))).toMatchObject({ kind: "pf", problemId: "tp-pair-a", pitfallId: pf });
  });
  it("rejects keys for content that doesn't exist (or isn't in the client bank)", () => {
    expect(parseKey("step:nope:tool")).toBeNull();
    expect(parseKey("step:tp-pair-a:sideways")).toBeNull();
    expect(parseKey("code:as-bfs-lock")).toBeNull();
    expect(parseKey("garbage")).toBeNull();
  });
});

describe("mistake log", () => {
  it("logs each missed question once, with how often it was missed", () => {
    let s = createLearner(T0);
    s = step(s, "tp-pair-a", "brute", 1, at(1));
    s = step(s, "tp-pair-a", "bottleneck", 2, at(2), "session", 1);
    s = step(s, "sw-short-a", "tool", 3, at(3), "daily", wrongPick("sw-short-a", "tool"));
    s = step(s, "tp-pair-a", "bottleneck", 2, at(4), "daily", 2);
    const log = mistakeLog(s);
    expect(log.map((e) => e.key)).toEqual([stepKey("tp-pair-a", "bottleneck"), stepKey("sw-short-a", "tool")]);
    expect(log[0]).toMatchObject({ misses: 2, answers: 2, status: "open", lastWrongPick: 2, label: "Bottleneck step", pattern: "two_pointers" });
    expect(log[0].sources.sort()).toEqual(["daily", "session"]);
  });

  it("marks a question fixed once it's answered right, and reopens it if missed again", () => {
    let s = step(createLearner(T0), "tp-pair-a", "tool", 2, at(1));
    s = step(s, "tp-pair-a", "tool", 1, at(5), "daily");
    expect(mistakeLog(s)[0].status).toBe("fixed");
    s = step(s, "tp-pair-a", "tool", 2, at(9), "checkin");
    expect(mistakeLog(s)[0].status).toBe("open");
    s = applyReviewAnswer(s, { key: stepKey("tp-pair-a", "tool"), pick: 0, correct: true, at: at(10).toISOString() });
    expect(mistakeLog(s)[0].status).toBe("fixed");
  });

  it("lets the learner clear a mistake, until they miss it again", () => {
    const k = stepKey("tp-pair-a", "budget");
    let s = step(createLearner(T0), "tp-pair-a", "budget", 2, at(1));
    s = setCleared(s, k, true, at(2));
    expect(mistakeLog(s)[0].status).toBe("cleared");
    s = step(s, "tp-pair-a", "budget", 2, at(3));
    expect(mistakeLog(s)[0].status).toBe("open");
    s = setCleared(s, k, true, at(4));
    s = setCleared(s, k, false, at(5));
    expect(mistakeLog(s)[0].status).toBe("open");
  });

  it("covers coding attempts and warm-ups, but never baseline/final tests", () => {
    let s = createLearner(T0);
    s = applyAttempt(s, attempt("sw-short-a", at(1), false), at(1));
    s = applyAttempt(s, attempt("tp-walls-a", at(2), false, "assessment"), at(2));
    s = step(s, "hm-pairs-a", "tool", 2, at(3), "assessment");
    s = { ...s, warmups: [{ id: "w1", kind: "pitfall", refId: problemById["tp-pair-a"].pitfalls[0].id, reason: "", createdAt: at(4).toISOString(), tries: 0 }] };
    s = resolveWarmup(s, s.warmups[0], false, at(5), 1);
    const keys = mistakeLog(s).map((e) => e.key);
    expect(keys).toContain(codeKey("sw-short-a"));
    expect(keys).toContain(pitfallKey(problemById["tp-pair-a"].pitfalls[0].id));
    expect(keys).not.toContain(codeKey("tp-walls-a"));
    expect(keys).not.toContain(stepKey("hm-pairs-a", "tool"));
    expect(mistakeLog(s).find((e) => e.kind === "code")).toMatchObject({ mistake: "boundary", testsPassed: 5, testsTotal: 8 });
  });
});

describe("mistake statistics", () => {
  it("ranks topics by how often they're missed, not just raw counts", () => {
    let s = createLearner(T0);
    let m = 0;
    // Two pointers: 10 answers, 2 missed. Sliding window: 4 answers, 3 missed.
    for (let i = 0; i < 10; i++) s = step(s, "tp-pair-a", STEP_KINDS[i % 4], i < 2 ? 2 : 1, at(m++));
    for (let i = 0; i < 4; i++) s = step(s, "sw-short-a", STEP_KINDS[i % 4], i < 3 ? 2 : 1, at(m++));
    const st = mistakeStats(s, at(60));
    expect(st.byPattern[0].id).toBe("sliding_window");
    expect(st.byPattern[0]).toMatchObject({ answered: 4, missed: 3 });
    expect(st.byPattern[1]).toMatchObject({ id: "two_pointers", answered: 10, missed: 2 });
    expect(st.headline[0]).toMatch(/sliding window/i);
    expect(st.answered).toBe(14);
    expect(st.missesThisWeek).toBe(5);
  });

  it("names the tools picked when they don't fit", () => {
    let s = createLearner(T0);
    const tool = problemById["tp-pair-a"].path!.steps.find((x) => x.kind === "tool")!;
    const slide = tool.options.findIndex((o) => /sliding window/i.test(o.text));
    s = step(s, "tp-pair-a", "tool", 2, at(1), "session", slide);
    s = step(s, "tp-pair-a", "tool", 2, at(2), "daily", slide);
    const st = mistakeStats(s, at(10));
    expect(st.traps[0]).toEqual({ term: trapName(tool.options[slide].text), count: 2 });
    expect(st.toolVerdicts.no).toBe(2);
  });

  it("counts fixes in the weekly trend", () => {
    let s = step(createLearner(T0), "tp-pair-a", "tool", 2, at(1));
    s = applyReviewAnswer(s, { key: stepKey("tp-pair-a", "tool"), pick: 0, correct: true, at: at(2).toISOString() });
    const st = mistakeStats(s, at(3));
    expect(st.weeks).toHaveLength(8);
    expect(st.weeks.at(-1)).toMatchObject({ missed: 1, fixed: 1 });
    expect(st.fixedThisWeek).toBe(1);
    expect(st.fixed).toBe(1);
  });
});

describe("notebook", () => {
  it("saves, annotates and removes explanations, and keeps them through migration", () => {
    const k = stepKey("tp-pair-a", "tool");
    let s = saveToNotebook(createLearner(T0), k, at(1), 2);
    s = setNotebookNote(s, k, "Sorted means pointers can rule out a whole row.", at(2));
    expect(inNotebook(s, k)).toBe(true);
    expect(s.notebook[0]).toMatchObject({ note: "Sorted means pointers can rule out a whole row.", pick: 2 });
    expect(migrate(JSON.parse(JSON.stringify(s)))!.notebook).toEqual(s.notebook);
    s = removeFromNotebook(s, k, at(3));
    expect(inNotebook(s, k)).toBe(false);
    s = saveToNotebook(s, k, at(4));
    expect(inNotebook(s, k)).toBe(true);
    expect(s.notebook[0].note).toBe("Sorted means pointers can rule out a whole row.");
  });

  it("fills in the new fields for progress saved before they existed", () => {
    const old = JSON.parse(JSON.stringify(createLearner(T0)));
    delete old.notebook;
    delete old.warmupLog;
    delete old.reviewLog;
    delete old.cleared;
    const m = migrate(old)!;
    expect(m.notebook).toEqual([]);
    expect(m.warmupLog).toEqual([]);
    expect(m.cleared).toEqual({});
  });

  it("merges across devices: a deletion spreads, the latest note wins, logs are unions", () => {
    const k1 = stepKey("tp-pair-a", "tool");
    const k2 = codeKey("sw-short-a");
    let a = saveToNotebook(step(createLearner(T0), "tp-pair-a", "tool", 2, at(1)), k1, at(2));
    let b = migrate(JSON.parse(JSON.stringify(a)))!;
    a = removeFromNotebook(a, k1, at(5));
    a = { ...a, updatedAt: at(5).toISOString() };
    b = setNotebookNote(saveToNotebook(b, k2, at(3)), k2, "mine", at(4));
    b = applyReviewAnswer(b, { key: k1, pick: 1, correct: false, at: at(4).toISOString() });
    b = setCleared(b, k1, true, at(6));
    b = { ...b, updatedAt: at(6).toISOString() };
    const m = mergeLearners(a, b);
    expect(inNotebook(m, k1)).toBe(false);
    expect(inNotebook(m, k2)).toBe(true);
    expect(m.notebook.find((e) => e.id === k2)!.note).toBe("mine");
    expect(m.reviewLog).toHaveLength(1);
    expect(m.cleared[k1]).toBe(at(6).toISOString());
    expect(mergeLearners(b, a).notebook).toEqual(m.notebook);
  });
});

describe("explanations", () => {
  it("explains every step of every practice problem, with the budget arithmetic", () => {
    for (const p of practiceProblems) {
      for (const k of STEP_KINDS) {
        const ex = explain(stepKey(p.id, k), { pick: wrongPick(p.id, k) })!;
        expect(ex, `${p.id} ${k}`).toBeTruthy();
        expect(ex.picked).toBe(wrongPick(p.id, k));
        expect(ex.whyWrong?.length).toBeGreaterThan(5);
        expect(ex.reasoning).toHaveLength(4);
        expect(ex.reasoning.filter((r) => r.focus).map((r) => r.kind)).toEqual([k]);
        const budget = ex.reasoning.find((r) => r.kind === "budget")!;
        const answers = budget.math!.filter((m) => m.answer);
        expect(answers, p.id).toHaveLength(1);
        expect(answers[0].fits, p.id).toBe(true);
        // Everything slower than the answer is over budget.
        const slower = budget.math!.slice(0, budget.math!.indexOf(answers[0]));
        expect(slower.every((m) => !m.fits), p.id).toBe(true);
      }
    }
  });

  it("writes out the work behind a running time", () => {
    expect(costMath("O(n²)", 100000)).toMatchObject({ work: "100,000 × 100,000 = 10,000,000,000 steps", time: "about 100 seconds", fits: false });
    expect(costMath("O(n log n)", 100000)).toMatchObject({ fits: true });
    expect(costMath("O(n)", 100000)!.time).toBe("about 0.001 seconds");
    expect(complexityIn("Check every pair of lockers (O(n²))")).toBe("O(n²)");
  });

  it("ignores a 'wrong pick' that was actually right, and explains code and warm-ups", () => {
    const right = problemById["tp-pair-a"].path!.steps[0].options.findIndex((o) => o.ok);
    expect(explain(stepKey("tp-pair-a", "brute"), { pick: right })!.picked).toBeUndefined();
    const code = explain(codeKey("sw-short-a"), { mistake: "too_slow", testsPassed: 6, testsTotal: 7 })!;
    expect(code.whyWrong).toMatch(/too slow/i);
    expect(code.whyWrong).toMatch(/6 of 7/);
    const pf = problemById["tp-pair-a"].pitfalls[0];
    const ex = explain(pitfallKey(pf.id), { pick: (pf.answer + 1) % pf.options.length })!;
    expect(ex.answers).toEqual([pf.options[pf.answer]]);
    expect(ex.picked).toBe((pf.answer + 1) % pf.options.length);
    const crux = explain(cruxKey("tp-pair-a"), { seed: "w-1", pick: 0 })!;
    expect(crux.choices).toHaveLength(4);
    expect(crux.answers).toEqual([problemById["tp-pair-a"].crux]);
  });
});

describe("walkthroughs and videos", () => {
  it("has a walkthrough for every practice problem whose replay ends on the answer", () => {
    for (const p of practiceProblems) {
      const w = walks[p.id];
      expect(w, p.id).toBeTruthy();
      const lines = w.code.split("\n").length;
      expect(w.code.trim(), p.id).toBe(p.solution!.trim());
      const exit = w.items.at(-1)!;
      expect(exit.t).toBe("exit");
      expect(fmtV((exit as unknown as { value: V }).value, 999)).toBe(fmtV(w.result, 999));
      for (const it of w.items) if (it.t === "step" || it.t === "rows") expect(it.line >= 1 && it.line <= lines, `${p.id} line ${it.line}`).toBe(true);
      const states = replay(w);
      expect(states).toHaveLength(w.items.length);
      // Right before the main function returns, its variables are all there.
      const last = states[states.length - 2];
      expect(last.length).toBe(1);
      for (const param of p.params) expect(Object.keys(last[0].vars), `${p.id} ${param}`).toContain(param);
    }
  });

  it("keeps every video between 20 seconds and 2 minutes", () => {
    for (const p of practiceProblems) {
      for (const key of [stepKey(p.id, "tool"), stepKey(p.id, "budget"), codeKey(p.id), cruxKey(p.id)]) {
        const v = buildVideo(explain(key, { pick: 0, seed: "s" })!, walks[p.id]);
        expect(v.total, key).toBeLessThanOrEqual(MAX_SECONDS + 0.001);
        expect(v.total, key).toBeGreaterThan(20);
        expect(v.scenes.at(-1)!.scene).toMatchObject({ kind: "text", heading: "The takeaway" });
        expect(v.scenes.some((s) => s.scene.kind === "result")).toBe(true);
      }
    }
  });

  it("reads code aloud as words", () => {
    expect(speakable("Check lo < hi: 0 < 4 is true.")).toBe("Check lo is less than hi: 0 is less than 4 is true.");
    expect(speakable("total >= need")).toBe("total is at least need");
  });
});
