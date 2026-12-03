import { describe, expect, it } from "vitest";
import { _expectedDigests, _formSpec, _spotKey, AssessmentError, checkRun, GRACE_MS, gradeForm, sign, startForm, verifyReceipt } from "@/server/assessment";

const NOW = Date.UTC(2026, 11, 3, 15, 0, 0);

describe("server-graded baseline/final", () => {
  it("serves held-out content without any answers", () => {
    const s = startForm("A", NOW);
    const json = JSON.stringify(s);
    expect(s.problems).toHaveLength(3);
    expect(s.spot).toHaveLength(12);
    expect(json).not.toMatch(/"digest"|"expected"|"pattern"|"clue"|"crux"|"hints"|"solution"/);
    for (const item of s.spot) {
      const key = _spotKey(item.id);
      expect(item.phrases).toContain(key.clue);
      expect(item.phrases.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("checks a run without revealing expected outputs", () => {
    const s = startForm("B", NOW);
    const pid = s.problems[0].id;
    const good = checkRun(s.token, pid, _expectedDigests(pid), NOW + 60_000);
    expect(good.results.every((r) => r.passed)).toBe(true);
    const bad = checkRun(s.token, pid, _expectedDigests(pid).map((d) => ({ id: d.id, digest: "0".repeat(64) })), NOW + 60_000);
    expect(bad.results.some((r) => r.passed)).toBe(false);
    expect(JSON.stringify(good)).not.toMatch(/digest/);
  });

  it("scores a perfect form 100 with a verifiable receipt", () => {
    const s = startForm("A", NOW);
    const spec = _formSpec("A");
    const spot = spec.spot.map((id) => ({ id, chosen: _spotKey(id).pattern, cluePicked: _spotKey(id).clue }));
    const problems = spec.problems.map((id) => ({ id, results: _expectedDigests(id) }));
    const g = gradeForm(s.token, "2026-12-03", spot, problems, NOW + 20 * 60_000);
    expect(g.result.score).toBe(100);
    expect(g.result.solved).toBe(3);
    const r = verifyReceipt(g.receipt);
    expect(r).toMatchObject({ f: "A", score: 100, solved: 3, date: "2026-12-03" });
  });

  it("gives partial credit and no credit for a right clue with the wrong pattern", () => {
    const s = startForm("A", NOW);
    const spec = _formSpec("A");
    const [first, ...rest] = spec.spot;
    const other = _spotKey(first).pattern === "heap" ? "dp_1d" : "heap";
    const spot = [{ id: first, chosen: other, cluePicked: _spotKey(first).clue }, ...rest.map((id) => ({ id, chosen: _spotKey(id).pattern, cluePicked: "nope" }))];
    const half = _expectedDigests(spec.problems[0]).map((d, i) => (i % 2 ? d : { id: d.id, digest: "x" }));
    const g = gradeForm(s.token, "2026-12-03", spot, [{ id: spec.problems[0], results: half }], NOW);
    expect(g.result.solved).toBe(0);
    expect(g.result.spotPatternCorrect).toBe(11);
    expect(g.result.spotClueCorrect).toBe(0);
    expect(g.result.score).toBeGreaterThan(0);
    expect(g.result.score).toBeLessThan(30);
  });

  it("rejects tampered, expired and out-of-form requests", () => {
    const s = startForm("A", NOW);
    const [body, mac] = s.token.split(".");
    const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), f: "B" })).toString("base64url") + "." + mac;
    expect(() => checkRun(forged, _formSpec("B").problems[0], [], NOW)).toThrow(AssessmentError);
    expect(() => gradeForm(s.token, "2026-12-03", [], [], NOW + 30 * 60_000 + GRACE_MS + 1)).toThrow(/Time's up/);
    expect(() => checkRun(s.token, _formSpec("B").problems[0], [], NOW)).toThrow(/isn't part of this test/);
    expect(() => gradeForm(sign({ k: "receipt" }), "2026-12-03", [], [], NOW)).toThrow(AssessmentError);
    expect(verifyReceipt(s.token)).toBeNull();
  });
});
