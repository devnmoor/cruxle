/** Who can do what. Pure functions, shared by the server and the pages. */
import { addDays, dateKey } from "@/lib/engine/rng";
import type { LearnerState } from "@/lib/engine/state";
import { FREE_SESSIONS_PER_WEEK, SPRINT } from "./plan";

const DAY_MS = 86_400_000;

export interface PurchaseRow {
  starts_at: string;
  access_until: string;
  refunded_at: string | null;
}

export interface Access {
  /** A Sprint is running right now. */
  active: boolean;
  /** Bought a Sprint that wasn't refunded, now or in the past (keeps the final test open after it ends). */
  purchased: boolean;
  until: string | null;
}

export const NO_ACCESS: Access = { active: false, purchased: false, until: null };

export function accessFrom(rows: PurchaseRow[], now = new Date()): Access {
  const kept = rows.filter((r) => !r.refunded_at);
  if (!kept.length) return NO_ACCESS;
  const until = Math.max(...kept.map((r) => Date.parse(r.access_until)));
  return { active: until > now.getTime(), purchased: true, until: new Date(until).toISOString() };
}

/** A new Sprint starts now, or when the current one ends, so buying early never costs days. */
export function sprintWindow(rows: PurchaseRow[], now = new Date()): { starts_at: string; access_until: string } {
  const current = accessFrom(rows, now);
  const start = current.active ? Date.parse(current.until!) : now.getTime();
  return { starts_at: new Date(start).toISOString(), access_until: new Date(start + SPRINT.days * DAY_MS).toISOString() };
}

export function daysLeft(until: string | null, now = new Date()): number {
  // Five minutes of slack, so a device clock running slightly behind doesn't show an extra day.
  return until ? Math.max(0, Math.ceil((Date.parse(until) - now.getTime() - 5 * 60_000) / DAY_MS)) : 0;
}

/** Sessions a free learner has left this week. */
export function freeSessionsLeft(state: LearnerState, now = new Date()): number {
  const today = dateKey(now);
  const monday = addDays(today, -((now.getDay() + 6) % 7));
  const used = Object.entries(state.days).filter(([d, log]) => log.sessionDone && d >= monday && d <= today).length;
  return Math.max(0, FREE_SESSIONS_PER_WEEK - used);
}
