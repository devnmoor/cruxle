import raw from "@/content/bank.json";

export type PatternId =
  | "two_pointers"
  | "sliding_window"
  | "hash_map"
  | "binary_search"
  | "bfs_dfs"
  | "heap"
  | "intervals"
  | "dp_1d";

export type MistakeType = "misread" | "wrong_pattern" | "wrong_details" | "boundary" | "too_slow" | "couldnt_start";
export type TestCategory = "basic" | "edge" | "duplicates" | "negatives" | "constraint" | "large";

export interface Pattern {
  id: PatternId;
  name: string;
  short: string;
  tells: string[];
  color: string;
}

export interface BankTest {
  id: number;
  cat: TestCategory;
  visible: boolean;
  args?: unknown[];
  gen?: string;
  size?: string;
  expected?: unknown;
  digest?: string;
}

export interface Pitfall {
  id: string;
  mistake: MistakeType;
  q: string;
  options: string[];
  answer: number;
  why: string;
}

export interface Problem {
  id: string;
  family: string;
  pattern: PatternId;
  pool: "practice" | "assessment";
  title: string;
  difficulty: number;
  statement: string;
  fn: string;
  params: string[];
  starter: string;
  clue: string;
  crux: string;
  cruxKeywords: string[];
  hints: string[];
  solution: string | null;
  tests: BankTest[];
  pitfalls: Pitfall[];
  path?: ThinkingPath; // every practice problem has one
}

export type StepKind = "brute" | "budget" | "bottleneck" | "tool";
export type Verdict = "best" | "ok" | "slow" | "no";

export interface PathOption {
  text: string;
  ok: boolean;
  fb: string;
  best?: boolean;
  verdict?: Verdict;
  cost?: string;
}

export interface PathStep {
  kind: StepKind;
  prompt: string;
  note?: string;
  options: PathOption[];
}

/** The thinking path: brute force, budget, bottleneck, tool. */
export interface ThinkingPath {
  n: number;
  unit: string;
  steps: PathStep[];
}

export interface GlossaryTerm {
  id: string;
  term: string;
  aliases: string[];
  short: string;
  when: string;
  example: string;
  cost: string;
  group: "Running time" | "Data structures" | "Techniques" | "Vocabulary";
}

/** Client bank: practice content only. Held-out tests live in src/server/heldout.json. */
export interface Bank {
  version: string;
  patterns: Pattern[];
  problems: Problem[];
  glossary: GlossaryTerm[];
}

export const bank = raw as unknown as Bank;

export const PATTERN_IDS = bank.patterns.map((p) => p.id);
export const patternById = Object.fromEntries(bank.patterns.map((p) => [p.id, p])) as Record<PatternId, Pattern>;
export const problemById = Object.fromEntries(bank.problems.map((p) => [p.id, p])) as Record<string, Problem>;
export const glossaryById = Object.fromEntries(bank.glossary.map((t) => [t.id, t])) as Record<string, GlossaryTerm>;

export const practiceProblems = bank.problems.filter((p) => p.pool === "practice");

export const STEP_LABELS: Record<StepKind, { label: string; short: string; habit: string }> = {
  brute: { label: "Brute force", short: "Brute force", habit: "Start from the simplest correct approach and its cost" },
  budget: { label: "Budget", short: "Budget", habit: "Read the input limits to know how fast you need to be" },
  bottleneck: { label: "Bottleneck", short: "Bottleneck", habit: "Find the wasted work and the observation that removes it" },
  tool: { label: "Tool", short: "Tool", habit: "Pick an approach that fits, and know its tradeoffs" },
};
export const STEP_KINDS: StepKind[] = ["brute", "budget", "bottleneck", "tool"];

export function familyMembers(family: string): Problem[] {
  return bank.problems.filter((p) => p.family === family);
}

export const MISTAKE_LABELS: Record<MistakeType, { label: string; short: string; advice: string }> = {
  misread: {
    label: "Misread the problem",
    short: "Misread",
    advice: "Before planning, underline every constraint word: strictly, at most, inclusive, distinct, sorted, can be negative.",
  },
  wrong_pattern: {
    label: "Picked an approach that can't work",
    short: "Wrong approach",
    advice: "Before coding, say what the brute force wastes and which detail in the statement lets you skip it. If no detail backs your approach, keep looking.",
  },
  wrong_details: {
    label: "Right idea, wrong details",
    short: "Wrong details",
    advice: "Write the state, invariant or recurrence in one line before coding, then check it on the first example by hand.",
  },
  boundary: {
    label: "Boundary bugs",
    short: "Boundaries",
    advice: "Before submitting, run your loop in your head on: empty input, one element, all equal, and the very last index.",
  },
  too_slow: {
    label: "Correct but too slow",
    short: "Too slow",
    advice: "Read the input limits first. n = 100,000 means you need about O(n log n) or better; n <= 20 allows trying everything.",
  },
  couldnt_start: {
    label: "Couldn't get started",
    short: "Stuck at start",
    advice: "Solve the first example by hand and write down what you did. Your manual steps are usually the algorithm.",
  },
};

export const MISTAKES = Object.keys(MISTAKE_LABELS) as MistakeType[];
