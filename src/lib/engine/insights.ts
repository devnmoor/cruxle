/**
 * Patterns in how you learn: the observations the weekly report says out loud
 * (and that steer the schedule).
 */
import { MISTAKE_LABELS, PATTERN_IDS, patternById, type MistakeType, type PatternId } from "@/lib/bank";
import { band } from "./bkt";
import { skill, type LearnerState, type SpotAnswer } from "./state";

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

function reachHabit(log: SpotAnswer[]): Insight | null {
  const misses = log.filter((a) => a.chosen !== a.pattern).slice(-40);
  if (misses.length < 4) return null;
  const counts = new Map<PatternId, number>();
  for (const m of misses) counts.set(m.chosen, (counts.get(m.chosen) ?? 0) + 1);
  const [top, n] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  if (n < 3 || n / misses.length < 0.35) return null;
  return {
    id: "reach",
    title: `When unsure, you reach for ${patternById[top].name.toLowerCase()}`,
    detail: `${n} of your last ${misses.length} wrong picks were ${patternById[top].name.toLowerCase()}. Before choosing it, find the clue that justifies it: ${patternById[top].tells.slice(0, 2).join(", ")}.`,
    tone: "warn",
  };
}

function rushing(log: SpotAnswer[]): Insight | null {
  const timed = log.filter((a) => a.timerOn).slice(-80);
  const fast = timed.filter((a) => a.ms < 6000);
  const slow = timed.filter((a) => a.ms >= 6000);
  if (fast.length < 6 || slow.length < 6) return null;
  const fm = fast.filter((a) => a.chosen !== a.pattern).length / fast.length;
  const sm = slow.filter((a) => a.chosen !== a.pattern).length / slow.length;
  if (fm - sm < 0.2) return null;
  return {
    id: "rush",
    title: "You rush when the clock is running",
    detail: `${Math.round(fm * 100)}% of answers under 6 seconds were wrong, versus ${Math.round(sm * 100)}% when you took longer. Give every statement one more pass for constraints.`,
    tone: "warn",
  };
}

function fading(log: SpotAnswer[]): Insight | null {
  // Accuracy on a pattern right after practicing it vs. after a week away.
  const byPattern = new Map<PatternId, SpotAnswer[]>();
  for (const a of log) byPattern.set(a.pattern, [...(byPattern.get(a.pattern) ?? []), a]);
  let worst: { p: PatternId; drop: number; near: number; far: number } | null = null;
  for (const [p, answers] of byPattern) {
    const near: boolean[] = [];
    const far: boolean[] = [];
    for (let i = 1; i < answers.length; i++) {
      const gap = (new Date(answers[i].at).getTime() - new Date(answers[i - 1].at).getTime()) / 86400000;
      const ok = answers[i].chosen === answers[i].pattern;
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
    detail: `You get it right ${Math.round(worst.near * 100)}% of the time within a few days of practice, but ${Math.round(worst.far * 100)}% after a week off. Cruxle will bring it back sooner.`,
    tone: "info",
  };
}

/** "You spot DP fine but your base cases are wrong" vs. "you don't notice when a heap would help". */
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
    else if (band(r.pL) === "new" || band(r.pL) === "shaky") sentence = `You don't reliably notice when ${name.toLowerCase()} fits yet.`;
    else if (dominant && (band(im.pL) === "new" || band(im.pL) === "shaky"))
      sentence = `You spot ${name.toLowerCase()} fine, but ${MISTAKE_LABELS[dominant].label.toLowerCase()} trips you up.`;
    else if (band(im.pL) === "new" || band(im.pL) === "shaky") sentence = `You spot it; now build the implementation habit.`;
    else if (im.n < 3) sentence = `Promising start. A sibling problem will check that it sticks.`;
    else sentence = `Solid: you spot it and implement it.`;
    return { pattern: p, sentence, recognize: r.pL, implement: im.pL, mistake: dominant };
  });
}

export function learningInsights(state: LearnerState): Insight[] {
  const out = [reachHabit(state.spotLog), rushing(state.spotLog), fading(state.spotLog)].filter(Boolean) as Insight[];
  const strong = PATTERN_IDS.filter((p) => skill(state, `recognize:${p}`).pL >= 0.9);
  if (strong.length >= 2) {
    out.push({
      id: "strong",
      title: `You reliably spot ${strong.map((p) => patternById[p].name.toLowerCase()).join(", ")}`,
      detail: "These now show up less often in Spot the pattern, which makes room for your weaker patterns.",
      tone: "good",
    });
  }
  return out;
}
