/**
 * The weekly Mistake Report: why this week's answers went wrong, ranked, with the
 * evidence behind each finding and the exact questions to redo. Built from the same
 * logs as the Mistakes page, limited to the last seven days.
 */
import { MISTAKE_LABELS, patternById, problemById, STEP_KINDS, STEP_LABELS, type PatternId, type StepKind } from "@/lib/bank";
import { mistakeLog, mistakeStats, struggleScore, type MistakeEntry } from "./mistakes";
import type { LearnerState } from "./state";

const WEEK_MS = 7 * 86_400_000;
/** Below this, one bad answer would look like a habit. */
export const MIN_ANSWERS = 8;

export interface Finding {
  id: "mistake" | "step" | "trap" | "topic";
  title: string;
  evidence: string;
  fix: string;
}

export interface MistakeReport {
  ready: boolean;
  answered: number;
  missed: number;
  findings: Finding[];
  /** Miss rate this week and the week before, when both have enough answers to compare. */
  trend: { now: number; before: number } | null;
  redo: MistakeEntry[];
}

/** The learner's logs between two moments; everything the statistics read, nothing else. */
function between(s: LearnerState, from: number, to: number): LearnerState {
  const inside = (iso: string) => {
    const t = Date.parse(iso);
    return t > from && t <= to;
  };
  return {
    ...s,
    pathLog: s.pathLog.filter((a) => inside(a.at)),
    attempts: s.attempts.filter((a) => inside(a.endedAt)),
    warmupLog: s.warmupLog.filter((a) => inside(a.at)),
    reviewLog: s.reviewLog.filter((a) => inside(a.at)),
  };
}

const times = (n: number) => (n === 1 ? "once" : n === 2 ? "twice" : `${n} times`);

export function mistakeReport(state: LearnerState, now = new Date()): MistakeReport {
  const t = now.getTime();
  const week = between(state, t - WEEK_MS, t);
  const s = mistakeStats(week, now);
  const missed = s.byGroup.reduce((n, g) => n + g.missed, 0);
  const findings: (Finding & { weight: number })[] = [];

  const m = s.byMistake[0];
  if (m) {
    const last = [...week.attempts].reverse().find((a) => a.mistake === m.id && a.context !== "assessment");
    findings.push({
      id: "mistake",
      title: MISTAKE_LABELS[m.id].label,
      evidence: `It happened ${times(m.count)} this week.${last ? ` Most recently on ${problemById[last.problemId].title}${last.reasons[0] ? `: ${last.reasons[0]}` : "."}` : ""}`,
      fix: MISTAKE_LABELS[m.id].advice,
      weight: m.count >= 2 ? 4 : 0,
    });
  }

  const step = s.byGroup
    .filter((g) => STEP_KINDS.includes(g.id as StepKind) && g.answered >= 3 && g.missed > 0)
    .sort((a, b) => struggleScore(b) - struggleScore(a))[0];
  if (step) {
    const label = STEP_LABELS[step.id as StepKind];
    findings.push({
      id: "step",
      title: `Your reasoning breaks at the ${label.label.toLowerCase()} step`,
      evidence: `You missed it on ${step.missed} of ${step.answered} problems this week, your weakest step so far.`,
      fix: `${label.habit}. Say it out loud before you look at the options.`,
      weight: 3,
    });
  }

  const trap = s.traps[0];
  if (trap && trap.count >= 2) {
    findings.push({
      id: "trap",
      title: `You reach for ${trap.term.toLowerCase()} when it doesn't fit`,
      evidence: `You picked it first ${times(trap.count)} this week on problems it doesn't solve in time.`,
      fix: "Before you commit to a tool, name the detail in the statement that makes it valid. If you can't, it's a guess.",
      weight: 2,
    });
  }

  const topic = s.byPattern.find((r) => r.answered >= 3 && r.missed > 0);
  if (topic) {
    findings.push({
      id: "topic",
      title: `${patternById[topic.id as PatternId].name} needs the most work`,
      evidence: `You missed ${topic.missed} of ${topic.answered} answers on it this week.`,
      fix: "Redo the questions below, then let the next session bring it back in a problem you haven't seen.",
      weight: 1,
    });
  }

  const before = mistakeStats(between(state, t - 2 * WEEK_MS, t - WEEK_MS), new Date(t - WEEK_MS));
  const beforeMissed = before.byGroup.reduce((n, g) => n + g.missed, 0);

  // Redo what the findings point at first, then whatever was missed most recently.
  const score = (e: MistakeEntry) => (step && e.step === step.id ? 2 : 0) + (m && e.mistake === m.id ? 2 : 0) + (topic && e.pattern === topic.id ? 1 : 0);
  const redo = mistakeLog(state)
    .filter((e) => e.status === "open")
    .map((e, i) => ({ e, i }))
    .sort((a, b) => score(b.e) - score(a.e) || a.i - b.i)
    .slice(0, 3)
    .map((x) => x.e);

  return {
    ready: s.answered >= MIN_ANSWERS,
    answered: s.answered,
    missed,
    findings: findings.sort((a, b) => b.weight - a.weight).map(({ weight: _w, ...f }) => f),
    trend: s.answered >= MIN_ANSWERS && before.answered >= MIN_ANSWERS ? { now: missed / s.answered, before: beforeMissed / before.answered } : null,
    redo,
  };
}
