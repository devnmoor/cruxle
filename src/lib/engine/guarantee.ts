/**
 * The six-week program: which days count, when the final opens, and the rules of a
 * score guarantee. The guarantee is NOT offered right now (`offered: false`): its
 * bar has to come from pilot results first. The rules stay here, tested, for then.
 *
 *   Take the baseline, practice 20 active minutes a day for 6 weeks (a few
 *   streak repairs allowed), then take the final test. If your Unseen Problem
 *   Score doesn't beat your baseline, you get a full refund or 6 more weeks free.
 *
 * Anti-gaming:
 *   - Baseline and final use held-out problems that never appear in practice,
 *     with the two forms counterbalanced (A->B or B->A at random).
 *   - Only *active* minutes count (tab visible + recent interaction).
 *   - If the week-1 check-in is far above the baseline, the check-in becomes the
 *     baseline, so tanking the first test on purpose doesn't pay.
 *
 * Every number here is a parameter to be set from pilot data before launch.
 */
import { addDays, daysBetween } from "./rng";
import type { LearnerState } from "./state";

export const GUARANTEE = {
  offered: false as boolean, // turning this on is a public promise; see docs/PAYMENTS_SETUP.md first
  programDays: 42,
  minutesPerDay: 20,
  busyDayMinutes: 10,
  maxBusyDaysPerWeek: 1, // a 10-minute "busy day" session can count once a week
  maxRepairs: 4,
  baselineJumpPoints: 15, // week-1 check-in this far above baseline replaces it
  marginPoints: 0, // final must beat baseline by more than this (set from pilot data)
};

export type DayStatus = "qualified" | "busy" | "repaired" | "missed" | "today" | "future";

export interface GuaranteeStatus {
  enrolled: boolean;
  day: number; // 1-based program day
  dayStatuses: { date: string; status: DayStatus; minutes: number }[];
  qualifiedDays: number;
  missedDays: number; // not covered by repairs
  repairsLeft: number;
  onTrack: boolean;
  finalUnlocked: boolean;
  effectiveBaseline: number | null;
  outcome: "pending" | "improved" | "refund_eligible" | "forfeited";
}

export function effectiveBaseline(state: LearnerState): { score: number; reason: string } | null {
  const b = state.program.baseline;
  if (!b) return null;
  if (state.program.adjustedBaseline) return { score: state.program.adjustedBaseline.score, reason: state.program.adjustedBaseline.reason };
  return { score: b.score, reason: "Day 1 baseline" };
}

/** Call after the week-1 check-in. Returns the state with an adjusted baseline if needed. */
export function maybeAdjustBaseline(state: LearnerState, checkinScore: number, on: string): LearnerState {
  const b = state.program.baseline;
  if (!b || state.program.adjustedBaseline || !state.program.startedOn) return state;
  if (daysBetween(state.program.startedOn, on) > 9) return state; // only the first week's check-in
  if (checkinScore > b.score + GUARANTEE.baselineJumpPoints) {
    return {
      ...state,
      program: {
        ...state.program,
        adjustedBaseline: {
          score: checkinScore,
          on,
          reason: `Your week-1 check-in (${checkinScore}) was far above your Day 1 baseline (${b.score}), so it became your baseline.`,
        },
      },
    };
  }
  return state;
}

export function guaranteeStatus(state: LearnerState, today: string): GuaranteeStatus {
  const start = state.program.startedOn;
  const repairsLeft = GUARANTEE.maxRepairs - state.repairsUsed;
  if (!start || !state.program.baseline) {
    return {
      enrolled: false, day: 0, dayStatuses: [], qualifiedDays: 0, missedDays: 0, repairsLeft,
      onTrack: false, finalUnlocked: false, effectiveBaseline: null, outcome: "pending",
    };
  }
  const day = Math.min(GUARANTEE.programDays, daysBetween(start, today) + 1);
  const statuses: GuaranteeStatus["dayStatuses"] = [];
  const busyUsedByWeek = new Map<number, number>();
  let qualified = 0;
  let missed = 0;
  for (let i = 0; i < GUARANTEE.programDays; i++) {
    const date = addDays(start, i);
    const log = state.days[date];
    const minutes = Math.floor((log?.activeMs ?? 0) / 60000);
    const offset = daysBetween(start, date);
    let status: DayStatus;
    if (date > today) status = "future";
    else if (minutes >= GUARANTEE.minutesPerDay) status = "qualified";
    else if (log?.repaired) status = "repaired";
    else if (minutes >= GUARANTEE.busyDayMinutes && (busyUsedByWeek.get(Math.floor(offset / 7)) ?? 0) < GUARANTEE.maxBusyDaysPerWeek) {
      busyUsedByWeek.set(Math.floor(offset / 7), (busyUsedByWeek.get(Math.floor(offset / 7)) ?? 0) + 1);
      status = "busy";
    } else if (date === today) status = "today";
    else status = "missed";
    if (status === "qualified" || status === "busy" || status === "repaired") qualified++;
    if (status === "missed") missed++;
    statuses.push({ date, status, minutes });
  }
  const eb = effectiveBaseline(state);
  const finalUnlocked = daysBetween(start, today) + 1 >= GUARANTEE.programDays && (missed === 0 || !GUARANTEE.offered);
  let outcome: GuaranteeStatus["outcome"] = "pending";
  if (missed > 0) outcome = "forfeited";
  if (state.program.final && eb) {
    outcome = state.program.final.score > eb.score + GUARANTEE.marginPoints ? "improved" : missed === 0 ? "refund_eligible" : "forfeited";
  }
  return {
    enrolled: true,
    day,
    dayStatuses: statuses,
    qualifiedDays: qualified,
    missedDays: missed,
    repairsLeft,
    onTrack: missed === 0,
    finalUnlocked,
    effectiveBaseline: eb?.score ?? null,
    outcome,
  };
}

/** Use a streak repair on a missed day (only past days within the program). */
export function repairDay(state: LearnerState, date: string, today: string): LearnerState {
  if (state.repairsUsed >= GUARANTEE.maxRepairs || date >= today) return state;
  const log = state.days[date] ?? { activeMs: 0, sessionDone: false, busyDay: false };
  if (log.repaired) return state;
  return { ...state, repairsUsed: state.repairsUsed + 1, days: { ...state.days, [date]: { ...log, repaired: true } } };
}

/** Current daily streak (days with a finished session, counting repairs), ending today or yesterday. */
export function currentStreak(state: LearnerState, today: string): number {
  let n = 0;
  let d = state.days[today]?.sessionDone ? today : addDays(today, -1);
  while (true) {
    const log = state.days[d];
    if (!log || !(log.sessionDone || log.repaired)) break;
    n++;
    d = addDays(d, -1);
  }
  return n;
}
