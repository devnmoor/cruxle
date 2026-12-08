/**
 * Narrated traces of reference solutions (built by scripts/walkthroughs.py into
 * src/content/walkthroughs.json): types, value formatting, and state replay.
 * The JSON is loaded only when an explanation opens, so it never weighs on
 * the pages people practice on.
 */

/** A Python value as the build encodes it: lists stay arrays; other containers are tagged. */
export type V =
  | null
  | boolean
  | number
  | string
  | V[]
  | { t: V[] }
  | { d: [V, V][] }
  | { s: V[] }
  | { q: V[] }
  | { f: "inf" | "-inf" }
  | { l: V[]; more: number }
  | { r: string };

export interface CompRow {
  bind?: string;
  stages?: string[];
  skip?: string;
  more?: number;
}

export interface Clause {
  src: string;
  sub: string;
  ok: boolean;
}

export interface WStep {
  t: "step";
  line: number;
  d: number;
  kind: string;
  say: string;
  note?: string;
  stages?: string[];
  test?: { stages?: string[]; size?: number; clauses?: Clause[]; join?: "and" | "or"; skipped?: number };
  outcome?: boolean;
  bind?: string[];
  items?: CompRow[];
  value?: V;
  set: Record<string, V>;
  del?: string[];
}

export interface WRows {
  t: "rows";
  line: number;
  d: number;
  cols: string[];
  rows: V[][];
  set: Record<string, V>;
  del?: string[];
  say: string;
}

export interface WEnter {
  t: "enter";
  fn: string;
  d: number;
  set: Record<string, V>;
  params: string[];
}

export interface WExit {
  t: "exit";
  fn: string;
  d: number;
  value: V;
}

export interface WCall {
  t: "call";
  fn: string;
  d: number;
  args: Record<string, V>;
  value: V;
  say: string;
}

export type WItem = WStep | WRows | WEnter | WExit | WCall;

export interface Walkthrough {
  id: string;
  fn: string;
  code: string;
  args: V[];
  example: string;
  result: V;
  resultText: string;
  pointers: Record<string, string[]>;
  grids: Record<string, string[][]>;
  windows: string[][];
  linesRun: number;
  items: WItem[];
}

let cache: Promise<Record<string, Walkthrough>> | null = null;

/** Loads all walkthroughs once (about 35 KB compressed). */
export function loadWalkthroughs(): Promise<Record<string, Walkthrough>> {
  cache ??= import("@/content/walkthroughs.json").then((m) => (m.default as unknown as { walkthroughs: Record<string, Walkthrough> }).walkthroughs);
  return cache;
}

export async function loadWalkthrough(problemId: string): Promise<Walkthrough | null> {
  const all = await loadWalkthroughs();
  return all[problemId] ?? null;
}

// ------------------------------------------------------------------ values

export function isTagged<K extends string>(v: V, k: K): v is V & Record<K, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v) && k in v;
}

/** The items of a list-like value (list, tuple, deque, set), or null. */
export function seq(v: V): V[] | null {
  if (Array.isArray(v)) return v;
  if (isTagged(v, "t")) return (v as { t: V[] }).t;
  if (isTagged(v, "q")) return (v as { q: V[] }).q;
  if (isTagged(v, "s")) return (v as { s: V[] }).s;
  if (isTagged(v, "l")) return (v as { l: V[] }).l;
  return null;
}

export function kindOf(v: V): "list" | "tuple" | "deque" | "set" | "dict" | "scalar" {
  if (Array.isArray(v) || isTagged(v, "l")) return "list";
  if (isTagged(v, "t")) return "tuple";
  if (isTagged(v, "q")) return "deque";
  if (isTagged(v, "s")) return "set";
  if (isTagged(v, "d")) return "dict";
  return "scalar";
}

/** Python-like text for a value, shortened to `width` characters. */
export function fmtV(v: V, width = 60): string {
  const s = fmtRaw(v);
  return s.length <= width ? s : `${s.slice(0, width - 1)}…`;
}

function fmtRaw(v: V): string {
  if (v === null) return "None";
  if (typeof v === "boolean") return v ? "True" : "False";
  if (typeof v === "number") return String(v);
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(fmtRaw).join(", ")}]`;
  if (isTagged(v, "f")) return (v as { f: string }).f;
  if (isTagged(v, "r")) return (v as { r: string }).r;
  if (isTagged(v, "l")) {
    const x = v as { l: V[]; more: number };
    return `[${x.l.map(fmtRaw).join(", ")}, … ${x.more} more]`;
  }
  if (isTagged(v, "t")) {
    const t = (v as { t: V[] }).t;
    return `(${t.map(fmtRaw).join(", ")}${t.length === 1 ? "," : ""})`;
  }
  if (isTagged(v, "q")) return `deque([${(v as { q: V[] }).q.map(fmtRaw).join(", ")}])`;
  if (isTagged(v, "s")) {
    const s = (v as { s: V[] }).s;
    return s.length ? `{${s.map(fmtRaw).join(", ")}}` : "set()";
  }
  if (isTagged(v, "d")) return `{${(v as { d: [V, V][] }).d.map(([k, x]) => `${fmtRaw(k)}: ${fmtRaw(x)}`).join(", ")}}`;
  return "?";
}

/** A grid: a list of equal-length strings or of equal-length lists of scalars. */
export function asGrid(v: V): V[][] | null {
  const rows = Array.isArray(v) ? v : null;
  if (!rows || rows.length === 0 || rows.length > 12) return null;
  const cells = rows.map((r) => (typeof r === "string" ? r.split("") : Array.isArray(r) && r.every((x) => !Array.isArray(x) && (x === null || typeof x !== "object")) ? r : null));
  if (cells.some((r) => r === null)) return null;
  const w = cells[0]!.length;
  if (w === 0 || w > 12 || cells.some((r) => r!.length !== w)) return null;
  return cells as V[][];
}

// ------------------------------------------------------------------ replay

export interface Frame {
  fn: string;
  d: number;
  vars: Record<string, V>;
  order: string[]; // display order: parameters first, then in order of first assignment
  changed: string[]; // names changed by the latest item in this frame
}

/** Frame stacks after each item, so any step can be shown on its own (or jumped to in a video). */
export function replay(w: Walkthrough): Frame[][] {
  const out: Frame[][] = [];
  let stack: Frame[] = [];
  for (const it of w.items) {
    if (it.t === "enter") {
      const vars = { ...it.set };
      const order = [...it.params.filter((p) => p in vars), ...Object.keys(vars).filter((k) => !it.params.includes(k))];
      stack = [...stack.map((f) => ({ ...f, changed: [] })), { fn: it.fn, d: it.d, vars, order, changed: [] }];
    } else if (it.t === "exit") {
      stack = stack.slice(0, -1).map((f) => ({ ...f, changed: [] }));
    } else if (it.t === "step" || it.t === "rows") {
      const top = stack[stack.length - 1];
      if (top) {
        const vars = { ...top.vars, ...it.set };
        for (const k of it.del ?? []) delete vars[k];
        const order = [...top.order.filter((k) => k in vars), ...Object.keys(it.set).filter((k) => !top.order.includes(k))];
        stack = [...stack.slice(0, -1), { ...top, vars, order, changed: Object.keys(it.set) }];
      }
    } else {
      stack = stack.map((f) => ({ ...f, changed: [] }));
    }
    out.push(stack);
  }
  return out;
}

/** Index pointers to draw under a list: names of int variables pointing into it. */
export function pointersFor(w: Walkthrough, list: string, vars: Record<string, V>, length: number): { name: string; at: number }[] {
  const names = w.pointers[list] ?? [];
  return names
    .filter((n) => !/^[A-Z_]+$/.test(n))
    .map((n) => ({ name: n, at: vars[n] as number }))
    .filter((p) => typeof p.at === "number" && Number.isInteger(p.at) && p.at >= 0 && p.at < length);
}

/** Cells to mark in a grid: (row, col) variable pairs. The first pair is "current", later ones "looking at". */
export function gridMarks(w: Walkthrough, grid: string, vars: Record<string, V>, rows: number, cols: number): { r: number; c: number; names: string; main: boolean }[] {
  const pairs = w.grids[grid] ?? [];
  const out: { r: number; c: number; names: string; main: boolean }[] = [];
  pairs.forEach(([a, b], i) => {
    const r = vars[a];
    const c = vars[b];
    if (typeof r === "number" && typeof c === "number" && r >= 0 && r < rows && c >= 0 && c < cols) out.push({ r, c, names: `${a},${b}`, main: i === 0 });
  });
  return out;
}

/** A [lo, hi] range to shade under a list, when a window is declared for it. */
export function windowFor(w: Walkthrough, list: string, vars: Record<string, V>, length: number): [number, number] | null {
  const win = w.windows.find((x) => x[0] === list);
  if (!win) return null;
  const lo = vars[win[1]];
  const hi = vars[win[2]];
  if (typeof lo !== "number" || typeof hi !== "number") return null;
  const a = Math.max(0, lo);
  const b = Math.min(length - 1, hi);
  return a <= b ? [a, b] : null;
}

/** Turns code-ish captions into words a speech voice reads well. */
export function speakable(text: string): string {
  return text
    .replace(/\*\*/g, " to the power of ")
    .replace(/\/\//g, " integer-divided by ")
    .replace(/<=/g, " is at most ")
    .replace(/>=/g, " is at least ")
    .replace(/==/g, " equals ")
    .replace(/!=/g, " is not ")
    .replace(/\+=/g, " plus equals ")
    .replace(/-=/g, " minus equals ")
    .replace(/→/g, ", then ")
    .replace(/ < /g, " is less than ")
    .replace(/ > /g, " is greater than ")
    .replace(/ \* /g, " times ")
    .replace(/ - /g, " minus ")
    .replace(/ \+ /g, " plus ")
    .replace(/ % /g, " mod ")
    .replace(/\[([^\]]{0,20})\]/g, " at $1 ")
    .replace(/[_`]/g, " ")
    .replace(/O\(n²\)/g, "O of n squared")
    .replace(/O\(n³\)/g, "O of n cubed")
    .replace(/O\(n log n\)/g, "O of n log n")
    .replace(/O\(([^)]*)\)/g, "O of $1")
    .replace(/\s+/g, " ")
    .trim();
}
