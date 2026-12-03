import "server-only";
/**
 * Baseline and final tests, graded on the server.
 *
 * - Held-out content never ships in the client bundle. `startForm` returns the
 *   problems and read-and-plan items only when a learner starts the clock, with
 *   no answers: no verdicts, no feedback, no expected outputs.
 * - The browser runs the learner's code (Pyodide) and sends back a SHA-256 of
 *   each output. The server compares it with the expected digest.
 * - The test session is a signed, expiring token, and the final result comes
 *   with a signed receipt, so a score can't be edited in localStorage without
 *   detection once accounts sync results to the server.
 *
 * Stateless by design (works on serverless hosts). Set CRUXLE_SIGNING_SECRET in
 * production; without it, a development-only secret is used.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { BankTest, PathStep, TestCategory } from "@/lib/bank";
import { assessmentResult, type ApproachOutcome, type ProblemOutcome } from "@/lib/engine/scoring";
import type { AssessmentResult } from "@/lib/engine/state";
import raw from "./heldout.json";

export type FormId = "A" | "B";

interface HeldProblem {
  id: string;
  title: string;
  difficulty: number;
  statement: string;
  fn: string;
  params: string[];
  starter: string;
  tests: (BankTest & { digest: string })[];
}

/** A read-and-plan item: budget step + tool step, with answers (server only). */
interface HeldItem {
  id: string;
  statement: string;
  steps: PathStep[];
}

interface Heldout {
  version: string;
  forms: Record<FormId, { minutes: number; problems: string[]; items: string[] }>;
  problems: HeldProblem[];
  items: HeldItem[];
}

const heldout = raw as unknown as Heldout;
const problemById = new Map(heldout.problems.map((p) => [p.id, p]));
const itemById = new Map(heldout.items.map((s) => [s.id, s]));

export const GRACE_MS = 5 * 60_000; // network lag, a slow last run

// ------------------------------------------------------------------ signing

let devSecret: string | null = null;
function secret(): string {
  const s = process.env.CRUXLE_SIGNING_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && process.env.CRUXLE_ALLOW_DEV_SECRET !== "1") {
    throw new Error("Set CRUXLE_SIGNING_SECRET (16+ characters) to run baseline and final tests in production.");
  }
  devSecret ??= process.env.CRUXLE_SIGNING_SECRET || "cruxle-development-secret-do-not-use";
  return devSecret;
}

const b64 = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export function sign(payload: object): string {
  const body = b64(JSON.stringify(payload));
  const mac = createHmac("sha256", secret()).update(body).digest();
  return `${body}.${b64(mac)}`;
}

export function verify<T>(token: unknown): T | null {
  if (typeof token !== "string" || token.length > 4000) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const expected = createHmac("sha256", secret()).update(body).digest();
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

interface TestToken {
  k: "test";
  f: FormId;
  s: number; // started at (ms)
  e: number; // expires at (ms), includes grace
  n: string; // nonce
  v: string; // content version
}

// ------------------------------------------------------------------ public shapes (no answers)

export interface PublicTest {
  id: number;
  cat: TestCategory;
  visible: false;
  args?: unknown[];
  gen?: string;
  size?: string;
}

export interface PublicProblem {
  id: string;
  title: string;
  difficulty: number;
  statement: string;
  fn: string;
  params: string[];
  starter: string;
  tests: PublicTest[];
}

/** What the browser sees of an item: prompts and option texts only. */
export interface PublicItem {
  id: string;
  statement: string;
  steps: { kind: PathStep["kind"]; prompt: string; note?: string; options: { text: string }[] }[];
}

export interface StartedForm {
  token: string;
  form: FormId;
  minutes: number;
  expiresAt: number;
  problems: PublicProblem[];
  items: PublicItem[];
}

export function isForm(f: unknown): f is FormId {
  return f === "A" || f === "B";
}

export function startForm(form: FormId, now = Date.now()): StartedForm {
  const spec = heldout.forms[form];
  const expiresAt = now + spec.minutes * 60_000 + GRACE_MS;
  const token = sign({ k: "test", f: form, s: now, e: expiresAt, n: randomBytes(8).toString("hex"), v: heldout.version } satisfies TestToken);
  return {
    token,
    form,
    minutes: spec.minutes,
    expiresAt,
    problems: spec.problems.map((id) => {
      const p = problemById.get(id)!;
      return {
        id: p.id,
        title: p.title,
        difficulty: p.difficulty,
        statement: p.statement,
        fn: p.fn,
        params: p.params,
        starter: p.starter,
        tests: p.tests.map((t) => ({ id: t.id, cat: t.cat, visible: false as const, ...(t.args ? { args: t.args } : {}), ...(t.gen ? { gen: t.gen, size: t.size } : {}) })),
      };
    }),
    items: spec.items.map((id) => {
      const it = itemById.get(id)!;
      return {
        id: it.id,
        statement: it.statement,
        steps: it.steps.map((st) => ({ kind: st.kind, prompt: st.prompt, note: st.note, options: st.options.map((o) => ({ text: o.text })) })),
      };
    }),
  };
}

export class AssessmentError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function session(token: unknown, now: number): TestToken {
  const t = verify<TestToken>(token);
  if (!t || t.k !== "test" || !isForm(t.f)) throw new AssessmentError("This test session isn't valid. Start the test again.", 401);
  if (t.v !== heldout.version) throw new AssessmentError("The test changed since you started. Start it again.", 409);
  if (now > t.e) throw new AssessmentError("Time's up for this test session.", 410);
  return t;
}

export interface DigestReport {
  id: number;
  digest?: string;
}

function gradeProblem(problemId: string, reports: DigestReport[]): { results: { id: number; passed: boolean }[]; outcome: ProblemOutcome } {
  const p = problemById.get(problemId)!;
  const byId = new Map(reports.filter((r) => typeof r?.id === "number").map((r) => [r.id, r.digest]));
  const results = p.tests.map((t) => ({ id: t.id, passed: typeof byId.get(t.id) === "string" && byId.get(t.id) === t.digest }));
  const passed = results.filter((r) => r.passed).length;
  return { results, outcome: { id: p.id, solved: passed === p.tests.length, passed, total: p.tests.length } };
}

/** Pass/fail for one run during the test (no expected values are revealed). */
export function checkRun(token: unknown, problemId: unknown, reports: unknown, now = Date.now()) {
  const t = session(token, now);
  if (typeof problemId !== "string" || !heldout.forms[t.f].problems.includes(problemId)) throw new AssessmentError("That problem isn't part of this test.", 400);
  if (!Array.isArray(reports) || reports.length > 100) throw new AssessmentError("Malformed results.", 400);
  return { results: gradeProblem(problemId, reports as DigestReport[]).results };
}

/** The learner's picks for one item: an option index per step. */
export interface ItemAnswerIn {
  id: string;
  picks: number[];
}

export interface GradeOut {
  result: AssessmentResult;
  items: (ApproachOutcome & { id: string })[];
  receipt: string;
}

/** Final grading. Unanswered items and unrun tests count as wrong. */
export function gradeForm(token: unknown, date: unknown, itemsIn: unknown, problemsIn: unknown, now = Date.now()): GradeOut {
  const t = session(token, now);
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new AssessmentError("Malformed date.", 400);
  const spec = heldout.forms[t.f];
  const answers = new Map((Array.isArray(itemsIn) ? (itemsIn as ItemAnswerIn[]) : []).map((a) => [a?.id, a]));
  const items = spec.items.map((id) => {
    const it = itemById.get(id)!;
    const picks = Array.isArray(answers.get(id)?.picks) ? answers.get(id)!.picks : [];
    const right = (step: number) => typeof picks[step] === "number" && !!it.steps[step].options[picks[step]]?.ok;
    return { id, budgetCorrect: right(0), toolCorrect: right(1) };
  });
  const submitted = new Map((Array.isArray(problemsIn) ? (problemsIn as { id: string; results: DigestReport[] }[]) : []).map((p) => [p?.id, p?.results]));
  const problems = spec.problems.map((id) => gradeProblem(id, Array.isArray(submitted.get(id)) ? submitted.get(id)! : []).outcome);
  const result = assessmentResult(t.f, date, problems, items);
  const receipt = sign({ k: "receipt", f: t.f, score: result.score, solved: result.solved, started: t.s, graded: now, date, v: heldout.version });
  return { result: { ...result, receipt }, items, receipt };
}

export function verifyReceipt(receipt: unknown): { f: FormId; score: number; solved: number; started: number; graded: number; date: string } | null {
  const r = verify<{ k: string; f: FormId; score: number; solved: number; started: number; graded: number; date: string }>(receipt);
  return r && r.k === "receipt" ? r : null;
}

/** Test-only: the expected digests, so tests can simulate a correct submission. */
export function _expectedDigests(problemId: string): DigestReport[] {
  return problemById.get(problemId)!.tests.map((t) => ({ id: t.id, digest: t.digest }));
}

export function _formSpec(form: FormId) {
  return heldout.forms[form];
}

/** Test-only: the right option indices for an item's steps. */
export function _itemKey(id: string): { budget: number; tools: number[]; wrongTool: number } {
  const it = itemById.get(id)!;
  const tools = it.steps[1].options.flatMap((o, i) => (o.ok ? [i] : []));
  return { budget: it.steps[0].options.findIndex((o) => o.ok), tools, wrongTool: it.steps[1].options.findIndex((o) => !o.ok) };
}
