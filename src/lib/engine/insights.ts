/**
 * Patterns in how you learn: the observations the weekly report says out loud
 * (and that steer the schedule).
 */
import { MISTAKE_LABELS, PATTERN_IDS, patternById, STEP_LABELS, type MistakeType, type PatternId } from "@/lib/bank";
import { band } from "./bkt";
import { skill, type LearnerState, type StepAnswer } from "./state";

export interface Insight {
  id: string;
  title: string;
  detail: string;
  tone: "warn" | "good" | "info";
}

export function topMistakes(state: LearnerState, sinceIso?: string, limit = 3): { mistake: MistakeType; count: number }[] {
  const counts = new Map<MistakeType, number>();
  for (const a of state.attempts) {
    if (!a.mistake || (sinceIso && a.endedAt < sinceIso)) continue;
    counts.set(a.mistake, (counts.get(a.mistake) ?? 0) + 1);
  }
  return [...counts.entries()].map(([mistake, count]) => ({ mistake, count })).sort((a, b) => b.count - a.count).slice(0, limit);
}

/** Which thinking step breaks most often: "you read constraints well but miss the bottleneck". */
function stepHabit(log: StepAnswer[]): Insight | null {
  const recent = log.slice(-200);
  const acc = (["brute", "budget", "bottleneck", "tool"] as const)
    .map((k) => {
      const xs = recent.filter((a) => a.step === k);
      return { k, n: xs.length, acc: xs.length ? xs.filter((a) => a.tries === 1).length / xs.length : 0 };
    })
    .filter((x) => x.n >= 4);
  if (acc.length < 3) return null;
  const sorted = [...acc].sort((a, b) => a.acc - b.acc);
  const weak = sorted[0];
  const strong = sorted[sorted.length - 1];
  if (strong.acc - weak.acc < 0.25) return null;
  return {
    id: "steps",
    title: `${STEP_LABELS[strong.k].label} is your strongest step; ${STEP_LABELS[weak.k].label.toLowerCase()} is your weakest`,
    detail: `First-try accuracy: ${Math.round(strong.acc * 100)}% versus ${Math.round(weak.acc * 100)}%. The habit to build: ${STEP_LABELS[weak.k].habit.toLowerCase()}.`,
    tone: "warn",
  };
}

function rushing(log: StepAnswer[]): Insight | null {
  const timed = log.filter((a) => a.timerOn).slice(-160);
  const fast = timed.filter((a) => a.ms < 5000);
  const slow = timed.filter((a) => a.ms >= 5000);
  if (fast.length < 8 || slow.length < 8) return null;
  const fm = fast.filter((a) => a.tries > 1).length / fast.length;
  const sm = slow.filter((a) => a.tries > 1).length / slow.length;
  if (fm - sm < 0.2) return null;
  return {
    id: "rush",
    title: "You rush when the clock is running",
    detail: `${Math.round(fm * 100)}% of answers picked in under 5 seconds were wrong, versus ${Math.round(sm * 100)}% when you took longer. Read every option before picking.`,
    tone: "warn",
  };
}

function fading(log: StepAnswer[]): Insight | null {
  // Tool-step accuracy right after practicing a pattern vs. after a week away.
  const byPattern = new Map<PatternId, StepAnswer[]>();
  for (const a of log) if (a.step === "tool") byPattern.set(a.pattern, [...(byPattern.get(a.pattern) ?? []), a]);
  let worst: { p: PatternId; drop: number; near: number; far: number } | null = null;
  for (const [p, answers] of byPattern) {
    const near: boolean[] = [];
    const far: boolean[] = [];
    for (let i = 1; i < answers.length; i++) {
      const gap = (new Date(answers[i].at).getTime() - new Date(answers[i - 1].at).getTime()) / 86400000;
      const ok = answers[i].tries === 1;
      if (gap < 3) near.push(ok);
      else if (gap >= 7) far.push(ok);
    }
    if (near.length < 3 || far.length < 3) continue;
    const n = near.filter(Boolean).length / near.length;
    const f = far.filter(Boolean).length / far.length;
    if (n - f >= 0.3 && (!worst || n - f > worst.drop)) worst = { p, drop: n - f, near: n, far: f };
  }
  if (!worst) return null;
  return {
    id: "fade",
    title: `${patternById[worst.p].name} fades after a week away`,
    detail: `You pick a fitting approach ${Math.round(worst.near * 100)}% of the time within a few days of practice, but ${Math.round(worst.far * 100)}% after a week off. Cruxle will bring it back sooner.`,
    tone: "info",
  };
}

/** "You reason your way to DP fine but your base cases are wrong" vs. "you don't notice when a heap would help". */
export function skillSentences(state: LearnerState): { pattern: PatternId; sentence: string; recognize: number; implement: number; mistake?: MistakeType }[] {
  return PATTERN_IDS.map((p) => {
    const r = skill(state, `recognize:${p}`);
    const im = skill(state, `implement:${p}`);
    const mistakes = state.attempts.filter((a) => a.pattern === p && a.mistake).map((a) => a.mistake!) as MistakeType[];
    const counts = new Map<MistakeType, number>();
    for (const m of mistakes) counts.set(m, (counts.get(m) ?? 0) + 1);
    const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const name = patternById[p].name;
    let sentence: string;
    if (r.n + im.n === 0) sentence = `Not practiced yet.`;
    else if (band(r.pL) === "new" || band(r.pL) === "shaky") sentence = `You don't reliably reason your way to ${name.toLowerCase()} yet.`;
    else if (dominant && (band(im.pL) === "new" || band(im.pL) === "shaky"))
      sentence = `You reason it out fine, but ${MISTAKE_LABELS[dominant].label.toLowerCase()} trips you up in code.`;
    else if (band(im.pL) === "new" || band(im.pL) === "shaky") sentence = `You reason it out; now build the coding habit.`;
    else if (im.n < 3) sentence = `Promising start. A sibling problem will check that it sticks.`;
    else sentence = `Solid: you reason it out and code it.`;
    return { pattern: p, sentence, recognize: r.pL, implement: im.pL, mistake: dominant };
  });
}

export function learningInsights(state: LearnerState): Insight[] {
  const out = [stepHabit(state.pathLog), rushing(state.pathLog), fading(state.pathLog)].filter(Boolean) as Insight[];
  const strong = PATTERN_IDS.filter((p) => skill(state, `recognize:${p}`).pL >= 0.9);
  if (strong.length >= 2) {
    out.push({
      id: "strong",
      title: `You reliably reason your way to ${strong.map((p) => patternById[p].name.toLowerCase()).join(", ")}`,
      detail: "These show up less often in quick paths now, and their problems give you less scaffolding.",
      tone: "good",
    });
  }
  return out;
}
