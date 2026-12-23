import { describe, expect, it } from "vitest";
import { clockFace, clockRecord, continueClock, pauseClock, restartClock, resumeClock, startClock, stopClock } from "@/lib/engine/clock";

const MIN = 60_000;

describe("question clock", () => {
  it("counts up, or down and then over", () => {
    const c = startClock(0);
    expect(clockFace(c, 65_000, null).text).toBe("1:05");
    expect(clockFace(c, 65_000, 3).text).toBe("1:55");
    expect(clockFace(c, 3 * MIN + 42_000, 3)).toEqual({ text: "+0:42", over: true });
  });
  it("stops while paused and records the pause", () => {
    let c = pauseClock(startClock(0), MIN);
    expect(clockFace(c, 10 * MIN, null).text).toBe("1:00");
    c = resumeClock(c, 10 * MIN);
    expect(clockRecord(c, 11 * MIN)).toEqual({ ms: 2 * MIN, pausedMs: 9 * MIN, pauses: 1, restarts: 0 });
  });
  it("stops when answered, so reading isn't counted, and goes on with the next step", () => {
    let c = stopClock(startClock(0), MIN);
    expect(clockFace(c, 9 * MIN, null).text).toBe("1:00");
    c = continueClock(c, 9 * MIN);
    expect(clockRecord(c, 10 * MIN)).toEqual({ ms: 2 * MIN, pausedMs: 0, pauses: 0, restarts: 0 });
  });
  it("doesn't let a new step undo the learner's own pause", () => {
    const p = pauseClock(startClock(0), MIN);
    expect(continueClock(p, 2 * MIN)).toBe(p);
  });
  it("restarts only what's shown, never what's recorded", () => {
    const c = restartClock(startClock(0), 5 * MIN);
    expect(clockFace(c, 6 * MIN, null).text).toBe("1:00");
    expect(clockRecord(c, 6 * MIN)).toMatchObject({ ms: 6 * MIN, restarts: 1 });
  });
  it("ignores a double pause or resume, and can finish while paused", () => {
    const p = pauseClock(startClock(0), MIN);
    expect(pauseClock(p, 2 * MIN)).toBe(p);
    const r = resumeClock(p, 2 * MIN);
    expect(resumeClock(r, 3 * MIN)).toBe(r);
    expect(clockRecord(p, 4 * MIN)).toMatchObject({ ms: MIN, pausedMs: 3 * MIN });
  });
});
