/**
 * The explainer video: a timeline of scenes built from an explanation and its
 * walkthrough, at most two minutes long.
 *
 * The length depends on the question. Narrated scenes last as long as their
 * line takes to say; in the code run, steps with a "why" note are narrated and
 * the steps between them flash by with their computation on screen, so every
 * step of the run still appears. If the total runs over two minutes, the
 * least important code steps go first.
 */
import { approxSteps, statementGist, type Explanation, type MathRow } from "./explain";
import type { Walkthrough, WItem, WStep } from "@/lib/walkthrough";
import { speakable } from "@/lib/walkthrough";

export const MAX_SECONDS = 120;
const WORDS_PER_SECOND = 2.6;
const FAST = 1.3;

export type Scene =
  | { kind: "title"; title: string; sub: string }
  | { kind: "text"; heading: string; body: string[]; tone?: "wrong" | "right" | "plain"; tag?: string }
  | { kind: "math"; heading: string; rows: MathRow[]; note?: string }
  | { kind: "compare"; heading: string; rows: { text: string; verdict?: string; cost?: string }[] }
  | { kind: "example"; heading: string; example: string }
  | { kind: "trace"; items: number[] }
  | { kind: "result"; heading: string; result: string };

export interface TimedScene {
  scene: Scene;
  caption: string; // subtitles
  voice: string; // what the voice says ("" = no voice, a fast step)
  start: number;
  dur: number;
  fast: boolean;
  priority: number; // trace scenes: higher stays longer
}

export interface Video {
  scenes: TimedScene[];
  total: number;
  rate: number; // speech rate that fits the timeline
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const say = (s: string, min = 2.2, max = 15) => Math.min(max, Math.max(min, words(s) / WORDS_PER_SECOND + 0.5));
const firstSentence = (s: string) => (s.match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim();
const noComplexity = (s: string) => s.replace(/\s*\(O\([^)]*\)\)\s*$/, "");

/** The essential computation of a code step, short enough to say aloud after its note. */
export function stepCalc(it: WStep): string {
  if ((it.kind === "if" || it.kind === "while") && it.test) {
    const tf = it.outcome ? "true" : "false";
    if (it.test.clauses?.length) {
      const d = it.test.clauses[it.test.clauses.length - 1];
      return it.test.clauses.length > 1 && it.outcome && it.test.join === "and" ? "every part is true" : `${d.sub} is ${d.ok ? "true" : "false"}`;
    }
    const st = it.test.stages ?? [];
    if (typeof it.test.size === "number") return it.say.replace(/, so.*$/, "");
    return st.length > 2 ? `${st[st.length - 2]} is ${tf}` : tf;
  }
  if (it.kind === "for") return it.outcome ? (it.bind ?? []).join(", ") : "the loop ends";
  if (it.kind === "assign" && it.say.includes(", so ")) return it.say.slice(it.say.indexOf(", so ") + 5).replace(/\.$/, "");
  if ((it.kind === "assign" || it.kind === "aug" || it.kind === "return") && it.stages && it.stages.length >= 2) {
    const s = it.stages;
    const head = it.say.split(" = ")[0];
    if (it.kind === "aug") return `${s[1]} = ${s[s.length - 1]}`;
    if (it.kind === "return") return `return ${s[s.length - 1]}`;
    return s.length > 2 ? `${head} = ${s[1]} = ${s[s.length - 1]}` : `${head} = ${s[s.length - 1]}`;
  }
  return it.say.replace(/\.$/, "");
}

/**
 * Splits the run into beats, the way you'd narrate it: setup, then one beat per
 * round of a loop, a loop summary on its own, and the return on its own.
 */
export function beats(items: WItem[]): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  const flush = () => {
    if (cur.length) out.push(cur);
    cur = [];
  };
  items.forEach((it, i) => {
    if (it.t === "enter" || it.t === "exit") return;
    if (it.t === "rows") {
      flush();
      out.push([i]);
      return;
    }
    if (it.t === "step" && (it.kind === "for" || it.kind === "while")) flush();
    if (it.t === "step" && it.kind === "return" && it.d === 0) {
      flush();
      out.push([i]);
      return;
    }
    cur.push(i);
  });
  flush();
  return out;
}

const ACTION = new Set(["assign", "aug", "call", "del", "return"]);

/**
 * One spoken line for a beat: its notes, with the numbers of the steps they belong to.
 * A note already said in an earlier beat isn't repeated, except the beat's last one
 * (what happened this round). `said` collects the lines narrated so far.
 */
export function beatVoice(items: WItem[], beat: number[], said: Set<number> = new Set()): { voice: string; caption: string; priority: number } {
  const its = beat.map((i) => items[i]);
  const first = its[0];
  if (its.length === 1 && first.t === "rows") return { voice: `The next ${first.rows.length} rounds go the same way.`, caption: first.say.replace(/:$/, "."), priority: 3 };
  if (its.length === 1 && first.t === "step" && first.kind === "return") {
    const v = first.note ? `${first.note} ${stepCalc(first)}.` : first.say;
    return { voice: v, caption: v, priority: 5 };
  }
  const steps = its.filter((x): x is WStep => x.t === "step");
  const noted = steps.filter((x) => x.note);
  const fresh = noted.filter((x, i) => !said.has(x.line) || i === noted.length - 1);
  const repeat = fresh.length > 0 && fresh.every((x) => said.has(x.line));
  for (const x of noted) said.add(x.line);
  const parts: string[] = [];
  const pick = fresh.length > 2 ? [fresh[0], ...fresh.slice(-1)] : fresh;
  // In a round, the action (the last note) says what happened; the first says what was checked.
  for (const x of pick) {
    if (x.kind === "for" && !x.outcome) {
      parts.push(x.say); // the loop is over: say so, not what a round does
      continue;
    }
    const calc = ACTION.has(x.kind) || x.kind === "for" ? stepCalc(x) : "";
    parts.push(calc ? `${x.note!.replace(/\.$/, "")}: ${calc}.` : x.note!);
  }
  if (!parts.length) {
    const act = [...steps].reverse().find((x) => ACTION.has(x.kind)) ?? steps[0];
    if (act) parts.push(act.say);
    else if (first.t === "call") parts.push(first.say);
  }
  const voice = parts.join(" ");
  return { voice, caption: voice, priority: noted.length ? (repeat ? 2 : 3) : 1 };
}

export function buildVideo(ex: Explanation, w: Walkthrough | null): Video {
  const p = ex.problem;
  const out: Omit<TimedScene, "start">[] = [];
  const add = (scene: Scene, voice: string, opts: { caption?: string; min?: number; max?: number; priority?: number; fast?: boolean } = {}) =>
    out.push({
      scene,
      caption: opts.caption ?? voice,
      voice: opts.fast ? "" : speakable(voice),
      dur: opts.fast ? FAST : say(voice, opts.min, opts.max),
      fast: !!opts.fast,
      priority: opts.priority ?? 9,
    });

  // 1. What this is about
  const what = ex.ref.kind === "step" ? `the ${ex.label.toLowerCase()}` : ex.ref.kind === "code" ? "solving it in code" : "this warm-up";
  add({ kind: "title", title: p.title, sub: ex.label }, `${p.title}: ${what}, step by step.`, { min: 3 });
  const gist = statementGist(p.statement, 200);
  add({ kind: "text", heading: "The problem", body: [gist] }, firstSentence(gist), { caption: gist, min: 5.5 });

  // 2. The question and the wrong answer
  if (ex.ref.kind !== "code") add({ kind: "text", heading: "The question", body: [ex.question], tag: ex.label }, ex.question, { min: 3 });
  if (ex.picked !== undefined && ex.choices) {
    const picked = ex.choices[ex.picked].text;
    const why = ex.whyWrong ? firstSentence(ex.whyWrong) : "";
    add({ kind: "text", heading: "You picked", body: [picked, ex.whyWrong ?? ""].filter(Boolean), tone: "wrong" }, `You picked: ${picked}. ${why}`, { min: 4, max: 9 });
  } else if (ex.ref.kind === "code" && ex.whyWrong) {
    add({ kind: "text", heading: "Where it broke", body: [ex.whyWrong], tone: "wrong" }, `Where it broke: ${ex.whyWrong}`, { min: 3.5 });
  }
  if (ex.ref.kind === "pf" || ex.ref.kind === "crux") {
    const ans = ex.answers[0];
    add({ kind: "text", heading: "The answer", body: [ans, ex.whyRight], tone: "right" }, `The answer: ${ans.length > 160 ? firstSentence(ans) : ans}`, { min: 4 });
  }

  // 3. The reasoning: brief for each step, fuller for the step the question is about
  const n = p.path!.n;
  const N = n.toLocaleString("en-US");
  for (const r of ex.reasoning) {
    const full = r.focus || ex.ref.kind === "code";
    if (r.kind === "budget" && r.math) {
      const at = r.math.findIndex((m) => m.answer);
      const right = r.math[at];
      const slower = at > 0 ? r.math[at - 1] : undefined;
      const line = right
        ? `Budget: n is ${N}. ${right.label} is ${approxSteps(right.steps)} steps, ${right.time}: the slowest that fits.` +
          (full && slower ? ` ${slower.label} would be ${approxSteps(slower.steps)} steps, ${slower.time}. Too slow.` : "")
        : `Budget: ${r.answer}.`;
      add({ kind: "math", heading: "Budget", rows: r.math, note: `n = ${N} ${p.path!.unit}. About 100 million simple steps fit in a second.` }, line, { min: full ? 6 : 4 });
      continue;
    }
    if (r.kind === "tool" && r.compare) {
      const best = r.compare[0];
      add(
        { kind: "compare", heading: "Tool", rows: r.compare.map((c) => ({ text: c.text, verdict: c.verdict, cost: c.cost })) },
        `Tool: ${best.text}.` + (full ? ` ${firstSentence(best.fb)}` : ""),
        { min: full ? 6 : 4 },
      );
      continue;
    }
    const m = r.math?.[0];
    const line =
      r.kind === "brute"
        ? `Brute force: ${noComplexity(r.answer).toLowerCase()}.` + (m ? ` That's ${m.label}: ${approxSteps(m.steps)} steps, ${m.time}.` : "")
        : `${r.label}: ${r.answer}.` + (full && words(r.answer) < 16 ? ` ${firstSentence(r.why.replace(/^Right[.:]?\s*/, ""))}` : "");
    const body = [r.answer, r.why, ...(m ? [`${m.label}: ${m.work}, ${m.time}.`] : [])];
    add({ kind: "text", heading: r.label, body, tone: r.focus ? "right" : "plain", tag: r.focus ? "The step you missed" : undefined }, line, { min: full ? 5 : 3.5, max: full ? 10 : 7 });
  }

  // 4. Watch the reference solution run
  const traceFrom = out.length;
  if (w) {
    add({ kind: "example", heading: "Watch it run", example: w.example }, "Now watch the solution run on a small example.", { caption: `Example: ${w.example}`, min: 3.5 });
    const bs = beats(w.items);
    const said = new Set<number>();
    bs.forEach((b, k) => {
      const { voice, caption, priority } = beatVoice(w.items, b, said);
      const min = Math.min(8, 1.2 + 0.7 * b.length);
      add({ kind: "trace", items: b }, voice, { caption, priority: k === 0 ? Math.max(priority, 3) : priority, min, max: 10 });
    });
    add({ kind: "result", heading: "Answer", result: w.resultText }, `It returns ${w.resultText}.`, { min: 2.5, priority: 9 });
  }

  // 5. The takeaway
  const crux = words(ex.crux) > 28 ? firstSentence(ex.crux) : ex.crux;
  add({ kind: "text", heading: "The takeaway", body: [ex.crux, ...(ex.advice ? [`${ex.advice.title}: ${ex.advice.text}`] : [])], tone: "right" }, `The takeaway: ${crux}`, { min: 5, max: 11 });

  // Fit into two minutes.
  const total = () => out.reduce((a, s) => a + s.dur, 0);
  const middleOut = (xs: number[]) => {
    const mid = (traceFrom + out.length) / 2;
    return xs.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  };
  const traceIdx = (pred: (s: (typeof out)[number]) => boolean) => out.map((x, i) => (i > traceFrom && x.scene.kind === "trace" && pred(x) ? i : -1)).filter((i) => i >= 0);
  // Drop beats from the middle of the run, least important first; the first and last beats stay.
  for (let level = 0; level <= 3 && total() > MAX_SECONDS; level++) {
    const idx = traceIdx((x) => x.priority === level);
    const keep = new Set([traceFrom + 1, ...traceIdx(() => true).slice(-2)]);
    const gone = new Set<number>();
    for (const i of middleOut(idx.filter((i) => !keep.has(i)))) {
      if (total() - [...gone].reduce((a, j) => a + out[j].dur, 0) <= MAX_SECONDS) break;
      gone.add(i);
    }
    for (const i of [...gone].sort((a, b) => b - a)) out.splice(i, 1);
  }
  // d) last resort: speed everything up a little
  let rate = 1;
  if (total() > MAX_SECONDS) {
    rate = total() / MAX_SECONDS;
    for (const s of out) s.dur /= rate;
  }
  let start = 0;
  const scenes = out.map((s) => {
    const x = { ...s, start };
    start += s.dur;
    return x;
  });
  return { scenes, total: start, rate: Math.min(1.6, Math.max(1, rate)) };
}

export function sceneAt(v: Video, t: number): number {
  let lo = 0;
  let hi = v.scenes.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (v.scenes[mid].start <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}
