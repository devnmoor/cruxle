/**
 * The per-question clock measures time to answer. It starts when a question appears,
 * stops by itself once it's answered (reading the explanation isn't counted), and goes
 * on with the next step. What the learner sees (stopwatch or timer, a restarted timer)
 * is separate from what gets recorded: `spent` only ever grows while an unanswered
 * question is on screen, so nothing they press can make a question look faster.
 */
export interface ClockState {
  spentMs: number; // time with the question visible, up to `since`
  since: number | null; // running since; null while paused or answered
  answered: boolean; // stopped by itself, with the question still on screen
  shownFrom: number; // `spent` at the last restart; only the display starts over
  pausedMs: number;
  pausedAt: number | null;
  pauses: number;
  restarts: number;
}

export interface ClockRecord {
  ms: number;
  pausedMs: number;
  pauses: number;
  restarts: number;
}

export type ClockMode = "stopwatch" | "timer" | "hidden";
export interface ClockPrefs {
  mode: ClockMode;
  warmMin: number;
  thinkMin: number;
  problemMin: number;
}
export const CLOCK_DEFAULTS: ClockPrefs = { mode: "stopwatch", warmMin: 1, thinkMin: 3, problemMin: 10 };
export const CLOCK_CHOICES = { warmup: [1, 2, 3], think: [2, 3, 5, 8], problem: [10, 15, 20, 30, 45] };

export const startClock = (now: number): ClockState => ({ spentMs: 0, since: now, answered: false, shownFrom: 0, pausedMs: 0, pausedAt: null, pauses: 0, restarts: 0 });

export const spent = (c: ClockState, now: number): number => c.spentMs + (c.since === null ? 0 : Math.max(0, now - c.since));
export const shown = (c: ClockState, now: number): number => spent(c, now) - c.shownFrom;

export function pauseClock(c: ClockState, now: number): ClockState {
  return c.since === null ? c : { ...c, spentMs: spent(c, now), since: null, pausedAt: now, pauses: c.pauses + 1 };
}
export function resumeClock(c: ClockState, now: number): ClockState {
  return c.pausedAt === null ? c : { ...c, since: now, pausedAt: null, pausedMs: c.pausedMs + Math.max(0, now - c.pausedAt) };
}
/** Answered: stop counting, but keep the question in view. */
export function stopClock(c: ClockState, now: number): ClockState {
  return c.since === null ? c : { ...c, spentMs: spent(c, now), since: null, answered: true };
}
/** The next step. Leaves a clock the learner paused alone. */
export function continueClock(c: ClockState, now: number): ClockState {
  return c.answered ? { ...c, since: now, answered: false } : c;
}
export function restartClock(c: ClockState, now: number): ClockState {
  return { ...c, shownFrom: spent(c, now), restarts: c.restarts + 1 };
}
export function clockRecord(c: ClockState, now: number): ClockRecord {
  return { ms: Math.round(spent(c, now)), pausedMs: Math.round(c.pausedMs + (c.pausedAt === null ? 0 : now - c.pausedAt)), pauses: c.pauses, restarts: c.restarts };
}

/** "3:07", or for a timer the time left, then "+0:42" once it runs over. */
export function clockFace(c: ClockState, now: number, limitMin: number | null): { text: string; over: boolean } {
  const fmt = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  const t = shown(c, now);
  if (limitMin === null) return { text: fmt(t), over: false };
  const left = limitMin * 60_000 - t;
  return left > 0 ? { text: fmt(left + 999), over: false } : { text: `+${fmt(-left)}`, over: true };
}
