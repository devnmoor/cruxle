/**
 * Step-by-step explanations for any question in the mistake log: what was asked,
 * what was picked and why it doesn't work, the full reasoning (brute force,
 * budget with the arithmetic written out, bottleneck, tool), the crux, and what
 * to do next time. The code walkthrough comes from walkthroughs.json and is
 * joined in by the UI. Pure, so it can be tested and shared by the page,
 * the notebook and the video.
 */
import { MISTAKE_LABELS, problemById, STEP_LABELS, type MistakeType, type PathOption, type PathStep, type Problem, type StepKind, type Verdict } from "@/lib/bank";
import { parseKey, pitfallById, questionLabel, questionPrompt, type QuestionRef } from "./mistakes";
import { cruxQuestion } from "./planner";

export const STEPS_PER_SECOND = 1e8;

export interface MathRow {
  label: string; // "O(n²)"
  work: string; // "100,000 × 100,000 = 10,000,000,000 steps"
  time: string; // "about 100 seconds"
  steps: number;
  fits: boolean;
  answer?: boolean; // the right answer for the budget step
}

export interface ReasonStep {
  kind: StepKind;
  label: string;
  question: string;
  answer: string;
  why: string;
  math?: MathRow[];
  /** Tool step: every approach with its verdict and running time. */
  compare?: { text: string; verdict?: Verdict; cost?: string; fb: string }[];
  /** This is the step the question is about. */
  focus: boolean;
}

export interface Choice {
  text: string;
  right: boolean;
  fb?: string;
}

export interface Explanation {
  key: string;
  ref: QuestionRef;
  problem: Problem;
  label: string;
  question: string;
  choices?: Choice[];
  /** The learner's wrong answer, when known. */
  picked?: number;
  whyWrong?: string;
  answers: string[];
  whyRight: string;
  reasoning: ReasonStep[];
  crux: string;
  advice?: { title: string; text: string };
}

const nf = new Intl.NumberFormat("en-US");

function fmtSeconds(s: number): string {
  if (s >= 3600 * 24 * 365 * 100) return "longer than anyone can wait";
  if (s >= 3600 * 24 * 2) return `about ${nf.format(Math.round(s / 86400))} days`;
  if (s >= 7200) return `about ${nf.format(Math.round(s / 3600))} hours`;
  if (s >= 120) return `about ${nf.format(Math.round(s / 60))} minutes`;
  if (s >= 1.5) return `about ${nf.format(Math.round(s))} seconds`;
  if (s >= 0.95) return "about 1 second";
  if (s >= 0.001) return `about ${Number(s.toPrecision(1))} seconds`;
  return "well under a millisecond";
}

/** "about 1.7 million", the way the thinking paths say step counts. */
export function approxSteps(x: number): string {
  if (!Number.isFinite(x) || x >= 1e12) return "trillions of";
  if (x < 1000) return `about ${Math.round(x)}`;
  if (x < 1e6) return `about ${nf.format(Math.round(x / 100) * 100)}`;
  const [v, unit] = x < 1e9 ? [x / 1e6, "million"] : [x / 1e9, "billion"];
  return `about ${v >= 10 ? Math.round(v) : Number(v.toFixed(1))} ${unit}`;
}

function big(x: number): string {
  if (!Number.isFinite(x) || x > 1e18) return "more than a billion billion";
  return nf.format(Math.round(x));
}

/** The arithmetic behind a running time at input size n: work, steps, and time at ~100 million steps a second. */
export function costMath(label: string, n: number): MathRow | null {
  const lg = Math.max(1, Math.log2(n));
  const lgr = Math.round(lg);
  const N = nf.format(n);
  let steps: number;
  let work: string;
  switch (label) {
    case "O(1)":
      steps = 1;
      work = "1 step, whatever n is";
      break;
    case "O(log n)":
      steps = lg;
      work = `log₂ ${N} ≈ ${lgr} steps`;
      break;
    case "O(n)":
      steps = n;
      work = `${N} steps`;
      break;
    case "O(n log n)":
      steps = n * lg;
      work = `${N} × log₂ ${N} ≈ ${N} × ${lgr} = ${big(steps)} steps`;
      break;
    case "O(n²)":
      steps = n * n;
      work = `${N} × ${N} = ${big(steps)} steps`;
      break;
    case "O(n² log n)":
      steps = n * n * lg;
      work = `${N}² × ${lgr} ≈ ${big(steps)} steps`;
      break;
    case "O(n³)":
      steps = n ** 3;
      work = `${N} × ${N} × ${N} = ${big(steps)} steps`;
      break;
    case "O(2ⁿ)":
      steps = 2 ** Math.min(n, 1000);
      work = n <= 40 ? `2^${n} = ${big(steps)} steps` : `2^${N}: more steps than atoms in the universe`;
      break;
    default:
      return null;
  }
  const secs = steps / STEPS_PER_SECOND;
  return { label, work, time: fmtSeconds(secs), steps, fits: steps <= STEPS_PER_SECOND };
}

/** "Check every pair (O(n²))" -> "O(n²)". */
export function complexityIn(text: string): string | null {
  const m = text.match(/\((O\([^)]*\))\)\s*$/);
  return m ? m[1] : null;
}

const rightOptions = (s: PathStep) => s.options.filter((o) => o.ok);

function reasonStep(p: Problem, s: PathStep, focus: boolean): ReasonStep {
  const n = p.path!.n;
  const right = rightOptions(s);
  const best = right.find((o) => o.best) ?? right[0];
  const why = best.fb.replace(/^Right[.:]\s*/, "");
  const step: ReasonStep = { kind: s.kind, label: STEP_LABELS[s.kind].label, question: s.prompt, answer: best.text, why: why.charAt(0).toUpperCase() + why.slice(1), focus };
  if (s.kind === "brute") {
    const c = complexityIn(best.text);
    const m = c ? costMath(c, n) : null;
    if (m) step.math = [m];
  }
  if (s.kind === "budget") {
    step.math = s.options.map((o) => ({ ...(costMath(o.text, n) ?? { label: o.text, work: "", time: "", steps: 0, fits: o.ok }), answer: o.ok }));
  }
  if (s.kind === "tool") {
    const order: Verdict[] = ["best", "ok", "slow", "no"];
    step.compare = [...s.options]
      .sort((a, b) => order.indexOf(a.verdict ?? "no") - order.indexOf(b.verdict ?? "no"))
      .map((o) => ({ text: o.text, verdict: o.verdict, cost: o.cost, fb: o.fb }));
    if (right.length > 1) step.answer = `${best.text} (${right.length - 1} other approach${right.length > 2 ? "es" : ""} also work${right.length > 2 ? "" : "s"})`;
  }
  return step;
}

export interface ExplainContext {
  /** The wrong answer (option index), if known. */
  pick?: number;
  /** Seed of a "which insight" warm-up (its queue item id), to rebuild its options. */
  seed?: string;
  /** Coding: the diagnosed mistake and test results. */
  mistake?: MistakeType | null;
  testsPassed?: number;
  testsTotal?: number;
}

export function explain(key: string, ctx: ExplainContext = {}): Explanation | null {
  const ref = parseKey(key);
  if (!ref) return null;
  const p = problemById[ref.problemId];
  const steps = p.path?.steps ?? [];
  const reasoning = steps.map((s) => reasonStep(p, s, ref.kind === "step" && s.kind === ref.step));
  const base = { key, ref, problem: p, label: questionLabel(ref), question: questionPrompt(ref), reasoning, crux: p.crux };

  if (ref.kind === "step") {
    const s = steps.find((x) => x.kind === ref.step)!;
    const right = rightOptions(s);
    const picked = ctx.pick !== undefined && s.options[ctx.pick] && !s.options[ctx.pick].ok ? ctx.pick : undefined;
    return {
      ...base,
      choices: s.options.map((o: PathOption) => ({ text: o.text, right: o.ok, fb: o.fb })),
      picked,
      whyWrong: picked !== undefined ? s.options[picked].fb : undefined,
      answers: right.map((o) => o.text),
      whyRight: (right.find((o) => o.best) ?? right[0]).fb,
      advice: { title: `The ${STEP_LABELS[s.kind].label.toLowerCase()} habit`, text: `${STEP_LABELS[s.kind].habit}.` },
    };
  }

  if (ref.kind === "pf") {
    const pf = pitfallById[ref.pitfallId!];
    const picked = ctx.pick !== undefined && ctx.pick !== pf.answer && pf.options[ctx.pick] !== undefined ? ctx.pick : undefined;
    return {
      ...base,
      choices: pf.options.map((o, i) => ({ text: o, right: i === pf.answer })),
      picked,
      answers: [pf.options[pf.answer]],
      whyRight: pf.why,
      advice: { title: MISTAKE_LABELS[pf.mistake].label, text: MISTAKE_LABELS[pf.mistake].advice },
    };
  }

  if (ref.kind === "crux") {
    const cq = ctx.seed ? cruxQuestion(p.id, ctx.seed) : null;
    const picked = cq && ctx.pick !== undefined && ctx.pick !== cq.answer ? ctx.pick : undefined;
    return {
      ...base,
      choices: cq ? cq.options.map((o, i) => ({ text: o, right: i === cq.answer })) : undefined,
      picked,
      whyWrong: picked !== undefined ? "That insight belongs to a different kind of problem. Match the insight to the detail in this statement that makes it work." : undefined,
      answers: [p.crux],
      whyRight: "This is the observation that turns the brute force into the fast solution for this problem.",
      advice: { title: "Name the insight", text: "After every problem, say the trick in one sentence. Saying it is what makes it carry over to new problems." },
    };
  }

  // Coding
  const m = ctx.mistake ?? null;
  const tests = ctx.testsTotal ? ` It passed ${ctx.testsPassed ?? 0} of ${ctx.testsTotal} tests.` : "";
  return {
    ...base,
    whyWrong: m ? `${MISTAKE_LABELS[m].label}.${tests}` : tests.trim() || undefined,
    answers: [reasoning.find((r) => r.kind === "tool")?.answer ?? p.clue],
    whyRight: p.crux,
    advice: m ? { title: MISTAKE_LABELS[m].label, text: MISTAKE_LABELS[m].advice } : { title: "Next time", text: "Plan it in four steps before writing code: brute force, budget, bottleneck, tool." },
  };
}

/** The first paragraph(s) of a statement, up to about `max` characters, without markdown. */
export function statementGist(statement: string, max = 260): string {
  const paras = statement.split(/\n{2,}/).filter((b) => !b.trim().startsWith("- "));
  let out = "";
  for (const para of paras) {
    const clean = para.replace(/\n/g, " ").replace(/`([^`]+)`/g, "$1").replace(/\*\*?([^*]+)\*\*?/g, "$1").trim();
    if (out && out.length + clean.length > max) break;
    out = out ? `${out} ${clean}` : clean;
    if (out.length > max) break;
  }
  return out.length > max + 40 ? `${out.slice(0, max).replace(/\s+\S*$/, "")}…` : out;
}

export function stepTitle(kind: StepKind): string {
  return STEP_LABELS[kind].label;
}
