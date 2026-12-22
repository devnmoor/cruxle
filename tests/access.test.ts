import { describe, expect, it } from "vitest";
import { accessFrom, daysLeft, freeSessionsLeft, sprintWindow, type PurchaseRow } from "@/lib/access";
import { createLearner } from "@/lib/engine/state";
import { paymentsOn, priceLabel, SPRINT } from "@/lib/plan";

const NOW = new Date("2027-01-13T15:00:00"); // a Wednesday
const DAY = 86_400_000;
const row = (from: number, to: number, refunded = false): PurchaseRow => ({
  starts_at: new Date(NOW.getTime() + from * DAY).toISOString(),
  access_until: new Date(NOW.getTime() + to * DAY).toISOString(),
  refunded_at: refunded ? NOW.toISOString() : null,
});

describe("access", () => {
  it("is off by default, so deploying this changes nothing until it's switched on", () => {
    expect(paymentsOn).toBe(false);
  });
  it("lasts until the Sprint ends, then keeps only what was bought", () => {
    expect(accessFrom([row(-10, 32)], NOW)).toMatchObject({ active: true, purchased: true });
    expect(accessFrom([row(-50, -8)], NOW)).toMatchObject({ active: false, purchased: true });
    expect(accessFrom([], NOW)).toMatchObject({ active: false, purchased: false });
  });
  it("ignores refunded purchases", () => {
    expect(accessFrom([row(-1, 41, true)], NOW)).toMatchObject({ active: false, purchased: false });
    expect(daysLeft(accessFrom([row(-1, 41, true), row(-40, 2)], NOW).until, NOW)).toBe(2);
  });
  it("starts a second Sprint when the first ends", () => {
    expect(sprintWindow([], NOW).starts_at).toBe(NOW.toISOString());
    const first = row(-39, 3);
    const next = sprintWindow([first], NOW);
    expect(next.starts_at).toBe(first.access_until);
    expect(Date.parse(next.access_until) - Date.parse(next.starts_at)).toBe(SPRINT.days * DAY);
  });
  it("counts free sessions from Monday to Sunday", () => {
    const s = createLearner(NOW, "x");
    const done = { activeMs: 0, sessionDone: true, busyDay: false };
    s.days = { "2027-01-10": done, "2027-01-11": done, "2027-01-12": { ...done, sessionDone: false }, "2027-01-13": done };
    expect(freeSessionsLeft(s, NOW)).toBe(1); // Sunday the 10th belongs to last week
    s.days["2027-01-12"] = done;
    expect(freeSessionsLeft(s, NOW)).toBe(0);
    expect(freeSessionsLeft(s, new Date("2027-01-17T23:00:00"))).toBe(0); // Sunday
    expect(freeSessionsLeft(s, new Date("2027-01-18T00:30:00"))).toBe(3); // Monday
  });
  it("formats prices", () => {
    expect(priceLabel(3900)).toBe("$39");
    expect(priceLabel(3950)).toBe("$39.50");
  });
});
