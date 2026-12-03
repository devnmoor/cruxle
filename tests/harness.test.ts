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

function runAll(problemId: string, code: string) {
  const p = bank.problems.find((x) => x.id === problemId)!;
  const loaded = JSON.parse(harness.load(code, p.fn));
  if (!loaded.ok) return { loaded, results: [] as { status: string; id: number }[] };
  const results = p.tests.map((t) => JSON.parse(harness.run_test(JSON.stringify(t))));
  return { loaded, results };
}

describe("judge harness in Pyodide", () => {
  for (const p of bank.problems) {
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
});
