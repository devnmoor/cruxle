"use client";
/**
 * Main-thread client for the Python judge worker (/runner/worker.mjs).
 * Runs tests one at a time with a time limit each; if a test runs over, the
 * worker is terminated and respawned, and the test is marked "timeout".
 */
import type { BankTest, TestCategory } from "@/lib/bank";

/** "ran" = executed, but the answer is checked by the server (baseline/final). */
export type TestStatus = "passed" | "wrong" | "error" | "timeout" | "ran";

export interface TestResult {
  id: number;
  cat: TestCategory;
  status: TestStatus;
  visible: boolean;
  ms?: number;
  message?: string;
  line?: number | null;
  got?: string;
  stdout?: string;
  args?: unknown[];
  expected?: unknown;
  size?: string;
  digest?: string; // sha256 of the output, for server grading
}

export interface LoadError {
  kind: "syntax" | "error" | "missing" | "timeout" | "runtime";
  message: string;
  line?: number | null;
}

export interface RunReport {
  loadError?: LoadError;
  results: TestResult[];
  allPassed: boolean;
}

export const LIMIT_MS = { basic: 4000, large: 8000, load: 5000, boot: 90000 };

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> };

class TimeoutError extends Error {
  constructor() {
    super("timeout");
  }
}

class PythonRunner {
  private worker: Worker | null = null;
  private booted: Promise<void> | null = null;
  private seq = 0;
  private pending = new Map<number, Pending>();
  private loadedCode: { code: string; fn: string } | null = null;
  status: "idle" | "booting" | "ready" = "idle";
  private statusListeners = new Set<(s: PythonRunner["status"]) => void>();

  onStatus(fn: (s: PythonRunner["status"]) => void) {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => this.statusListeners.delete(fn);
  }

  private setStatus(s: PythonRunner["status"]) {
    this.status = s;
    this.statusListeners.forEach((f) => f(s));
  }

  /** Start loading Python in the background (call when a problem screen opens). */
  warm(): Promise<void> {
    if (this.booted) return this.booted;
    this.setStatus("booting");
    this.worker = new Worker("/runner/worker.mjs", { type: "module" });
    this.worker.onmessage = (e: MessageEvent) => {
      const { id, ok, result, error } = e.data as { id: number; ok: boolean; result?: unknown; error?: string };
      const p = this.pending.get(id);
      if (!p) return;
      clearTimeout(p.timer);
      this.pending.delete(id);
      if (ok) p.resolve(result);
      else p.reject(new Error(error));
    };
    this.worker.onerror = () => {
      for (const [, p] of this.pending) p.reject(new Error("The Python worker crashed."));
      this.pending.clear();
    };
    this.loadedCode = null;
    this.booted = this.call("ping", {}, LIMIT_MS.boot).then(() => this.setStatus("ready"));
    this.booted.catch(() => this.kill());
    return this.booted;
  }

  private kill() {
    this.worker?.terminate();
    this.worker = null;
    this.booted = null;
    this.loadedCode = null;
    for (const [, p] of this.pending) {
      clearTimeout(p.timer);
      p.reject(new Error("terminated"));
    }
    this.pending.clear();
    this.setStatus("idle");
  }

  private call<T>(type: string, payload: unknown, timeoutMs: number): Promise<T> {
    const id = ++this.seq;
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new TimeoutError());
      }, timeoutMs);
      this.pending.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
      this.worker!.postMessage({ id, type, payload });
    });
  }

  private async ensureLoaded(code: string, fn: string): Promise<LoadError | null> {
    await this.warm();
    if (this.loadedCode && this.loadedCode.code === code && this.loadedCode.fn === fn) return null;
    try {
      const r = await this.call<{ ok: boolean; kind?: LoadError["kind"]; message?: string; line?: number }>("load", { code, fn }, LIMIT_MS.load);
      if (!r.ok) return { kind: r.kind ?? "error", message: r.message ?? "Your code couldn't be loaded.", line: r.line };
      this.loadedCode = { code, fn };
      return null;
    } catch (e) {
      if (e instanceof TimeoutError) {
        this.kill();
        return { kind: "timeout", message: "Your code kept running while it was being loaded. Is there a loop outside the function?" };
      }
      return { kind: "runtime", message: String((e as Error).message) };
    }
  }

  async run(problem: { fn: string }, code: string, tests: Pick<BankTest, "id" | "cat" | "visible" | "args" | "gen" | "size" | "expected" | "digest">[], onProgress?: (done: number, total: number) => void): Promise<RunReport> {
    const loadError = await this.ensureLoaded(code, problem.fn);
    if (loadError) return { loadError, results: [], allPassed: false };
    const results: TestResult[] = [];
    for (let i = 0; i < tests.length; i++) {
      const t = tests[i];
      onProgress?.(i, tests.length);
      const base = { id: t.id, cat: t.cat, visible: t.visible, args: t.args, expected: t.expected, size: t.size };
      try {
        const r = await this.call<Omit<TestResult, "cat" | "visible">>("test", { test: t }, t.cat === "large" ? LIMIT_MS.large : LIMIT_MS.basic);
        results.push({ ...base, ...r });
      } catch (e) {
        if (e instanceof TimeoutError) {
          results.push({ ...base, status: "timeout", message: t.cat === "large" ? `Time limit exceeded on the large test (${t.size ?? "large input"}).` : "Time limit exceeded. Check for a loop that never ends." });
          this.kill();
          const reload = await this.ensureLoaded(code, problem.fn);
          if (reload) return { loadError: reload, results, allPassed: false };
        } else {
          results.push({ ...base, status: "error", message: String((e as Error).message) });
        }
      }
    }
    onProgress?.(tests.length, tests.length);
    return { results, allPassed: results.every((r) => r.status === "passed") };
  }
}

let instance: PythonRunner | null = null;
export function getRunner(): PythonRunner {
  if (!instance) instance = new PythonRunner();
  return instance;
}
