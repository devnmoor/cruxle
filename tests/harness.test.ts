/**
 * Runs the real browser judge (harness.py inside Pyodide) in Node against every
 * problem's reference solution, so a bank change or a Pyodide upgrade can't
 * silently break grading (e.g. digests computed in CPython must match Pyodide).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadPyodide, type PyodideInterface } from "pyodide";
import { bank } from "@/lib/bank";
import heldout from "@/server/heldout.json";
import { gradeForm, startForm, type FormId } from "@/server/assessment";

type AnyProblem = { id: string; fn: string; tests: Record<string, unknown>[] };
const allProblems = [...bank.problems, ...heldout.problems] as unknown as AnyProblem[];

const root = join(__dirname, "..");
const solutions: Record<string, string> = JSON.parse(readFileSync(join(root, "tests/fixtures/reference-solutions.json"), "utf8"));

let py: PyodideInterface;
let harness: { load: (code: string, fn: string) => string; run_test: (t: string) => string };

beforeAll(async () => {
  py = await loadPyodide();
  py.FS.writeFile("/home/pyodide/cruxgen.py", readFileSync(join(root, "public/runner/cruxgen.py"), "utf8"));
  py.FS.writeFile("/home/pyodide/harness.py", readFileSync(join(root, "public/runner/harness.py"), "utf8"));
  harness = py.pyimport("harness") as unknown as typeof harness;
});

function runAll(problemId: string, code: string, strip = false) {
  const p = allProblems.find((x) => x.id === problemId)!;
  const loaded = JSON.parse(harness.load(code, p.fn));
  if (!loaded.ok) return { loaded, results: [] as { status: string; id: number }[] };
  const results = p.tests.map((t) => {
    // strip=true simulates a baseline/final test: the browser gets no answers.
    const shown = strip ? Object.fromEntries(Object.entries(t).filter(([k]) => k !== "digest" && k !== "expected")) : t;
    return JSON.parse(harness.run_test(JSON.stringify(shown)));
  });
  return { loaded, results };
}

describe("judge harness in Pyodide", () => {
  for (const p of allProblems) {
    it(`accepts the reference solution for ${p.id}`, () => {
      const { loaded, results } = runAll(p.id, solutions[p.id]);
      expect(loaded.ok).toBe(true);
      const failed = results.filter((r) => r.status !== "passed");
      expect(failed).toEqual([]);
    });
  }

  it("reports wrong answers with what was returned", () => {
    const { results } = runAll("tp-pair-a", "def has_pair(nums, target):\n    return False\n");
    const wrong = results.filter((r) => r.status === "wrong");
    expect(wrong.length).toBeGreaterThan(0);
    expect((wrong[0] as { got?: string }).got).toBe("false");
  });

  it("reports runtime errors with the line number in the learner's code", () => {
    const { results } = runAll("tp-pair-a", "def has_pair(nums, target):\n    x = 1\n    return nums[10**9]\n");
    expect(results[0].status).toBe("error");
    expect((results[0] as { message?: string }).message).toMatch(/^Line 3: IndexError/);
  });

  it("reports syntax errors at load time", () => {
    const { loaded } = runAll("tp-pair-a", "def has_pair(nums, target)\n    return 1\n");
    expect(loaded).toMatchObject({ ok: false, kind: "syntax" });
  });

  it("asks for the right function name", () => {
    const { loaded } = runAll("tp-pair-a", "def solve(nums, target):\n    return 1\n");
    expect(loaded).toMatchObject({ ok: false, kind: "missing" });
  });

  for (const form of ["A", "B"] as FormId[]) {
    it(`grades held-out form ${form} on the server from browser-computed output hashes`, () => {
      const started = startForm(form);
      const problems = started.problems.map((p) => {
        // What the browser receives has no answers; run the reference through the real judge.
        expect(p.tests.every((t) => !("digest" in t) && !("expected" in t))).toBe(true);
        const { results } = runAll(p.id, solutions[p.id], true);
        expect(results.every((r) => r.status === "ran")).toBe(true);
        return { id: p.id, results: results.map((r) => ({ id: r.id, digest: (r as { digest?: string }).digest })) };
      });
      const graded = gradeForm(started.token, "2026-12-03", [], problems);
      expect(graded.result.solved).toBe(3);
      expect(graded.result.score).toBe(75); // all coding points, no reading answers submitted
      // A wrong solution must not pass.
      const wrong = started.problems.map((p) => {
        const { results } = runAll(p.id, `def ${p.fn}(*args):\n    return 0\n`, true);
        return { id: p.id, results: results.map((r) => ({ id: r.id, digest: (r as { digest?: string }).digest })) };
      });
      expect(gradeForm(started.token, "2026-12-03", [], wrong).result.solved).toBe(0);
    });
  }
});
