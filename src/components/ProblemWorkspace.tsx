"use client";
/**
 * One real problem. Practice mode: explain your plan first, then code, with a
 * 4-rung hint ladder (every rung used is recorded) and an AI coach that only
 * asks questions. Locked mode (baseline, check-in, final): no hints, no paste,
 * hidden tests, just a pass count.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { patternById, type PatternId, type Problem } from "@/lib/bank";
import { coachHint } from "@/lib/coach/client";
import type { TestOutcome } from "@/lib/engine/diagnosis";
import { getRunner, type LoadError, type RunReport, type TestResult } from "@/lib/runner";

/** Practice problems carry hints and a solution; server-graded test problems don't. */
export type WorkspaceProblem = Pick<Problem, "id" | "title" | "difficulty" | "statement" | "fn" | "params" | "starter"> &
  Partial<Pick<Problem, "pattern" | "hints" | "solution">> & {
    tests: Pick<Problem["tests"][number], "id" | "cat" | "visible" | "args" | "gen" | "size" | "expected" | "digest">[];
  };

/** Asks the server which "ran" results passed. */
export type RemoteCheck = (problemId: string, results: TestResult[]) => Promise<Record<number, boolean> | { error: string }>;
import { CodeEditor } from "./CodeEditor";
import { PatternPicker } from "./PatternPicker";
import { clock, Pre, RichText } from "./ui";

export interface WorkspaceResult {
  solved: boolean;
  hintsUsed: number;
  runs: number;
  submissions: number;
  declaredPattern: PatternId | null;
  plan: string;
  code: string;
  testsPassed: number;
  testsTotal: number;
  lastOutcomes: TestOutcome[];
  everRan: boolean;
  onlySyntaxErrors: boolean;
  codeChanged: boolean;
  ms: number;
  resultsSummary: string;
  digests: { id: number; digest?: string }[]; // output hashes from the last full run (server grading)
}

const RUNG_NAMES = ["A question", "The key observation", "The pattern", "Pseudocode"];

function show(v: unknown): string {
  const s = JSON.stringify(v);
  return s.length > 140 ? `${s.slice(0, 137)}...` : s;
}

export function summarize(report: RunReport | null): string {
  if (!report) return "not run";
  if (report.loadError) return `load error: ${report.loadError.message}`;
  const passed = report.results.filter((r) => r.status === "passed").length;
  const fails = report.results
    .filter((r) => r.status !== "passed")
    .slice(0, 4)
    .map((r) => `${r.cat} test ${r.status}${r.message ? ` (${r.message})` : ""}${r.visible && r.args ? ` input=${show(r.args)} expected=${show(r.expected)} got=${r.got ?? "-"}` : ""}`);
  return `${passed}/${report.results.length} passed. ${fails.join("; ")}`;
}

export function ProblemWorkspace({
  problem,
  mode,
  timerOn = true,
  onFinish,
  remainingMs,
  forceFinish = false,
  remoteCheck,
}: {
  problem: WorkspaceProblem;
  mode: "practice" | "locked";
  timerOn?: boolean;
  onFinish: (r: WorkspaceResult) => void;
  remainingMs?: number;
  /** Set when the test clock runs out: finishes with whatever the last run showed. */
  forceFinish?: boolean;
  remoteCheck?: RemoteCheck;
}) {
  const locked = mode === "locked";
  const [phase, setPhase] = useState<"plan" | "code" | "solved">(locked ? "code" : "plan");
  const [declared, setDeclared] = useState<PatternId | null>(null);
  const [plan, setPlan] = useState("");
  const [saidAloud, setSaidAloud] = useState(false);
  const [code, setCode] = useState(problem.starter);
  const [running, setRunning] = useState<null | { done: number; total: number; kind: "run" | "submit" }>(null);
  const [report, setReport] = useState<RunReport | null>(null);
  const [lastKind, setLastKind] = useState<"run" | "submit" | null>(null);
  const [stats, setStats] = useState({ runs: 0, submissions: 0, everRan: false, anyLoaded: false });
  const [hintsUsed, setHintsUsed] = useState(0);
  const [coachLog, setCoachLog] = useState<{ q: string; a: string; source: string }[]>([]);
  const [coachQ, setCoachQ] = useState("");
  const [coachBusy, setCoachBusy] = useState(false);
  const [pasteBlocked, setPasteBlocked] = useState(false);
  const [bootStatus, setBootStatus] = useState<string>("idle");
  const [showSolution, setShowSolution] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [digests, setDigests] = useState<{ id: number; digest?: string }[]>([]);
  const started = useRef(Date.now());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const runner = getRunner();
    const off = runner.onStatus(setBootStatus);
    runner.warm().catch(() => {});
    return () => {
      off();
    };
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setPhase(locked ? "code" : "plan");
    setCode(problem.starter);
    setReport(null);
    setHintsUsed(0);
    setDeclared(null);
    setPlan("");
    setCoachLog([]);
    setStats({ runs: 0, submissions: 0, everRan: false, anyLoaded: false });
    started.current = Date.now();
  }, [problem.id, problem.starter, locked]);

  const finishedRef = useRef(false);
  useEffect(() => {
    finishedRef.current = false;
  }, [problem.id]);
  useEffect(() => {
    if (forceFinish && !finishedRef.current) {
      finishedRef.current = true;
      onFinish(result(phase === "solved"));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forceFinish]);

  const visibleTests = useMemo(() => problem.tests.filter((t) => t.visible), [problem]);
  const elapsed = now - started.current;

  async function execute(kind: "run" | "submit") {
    const tests = kind === "run" && !locked ? visibleTests : problem.tests;
    setRunning({ done: 0, total: tests.length, kind });
    setLastKind(kind);
    let r = await getRunner().run(problem, code, tests, (done, total) => setRunning({ done, total, kind }));
    if (remoteCheck && !r.loadError && r.results.some((x) => x.status === "ran")) {
      const verdict = await remoteCheck(problem.id, r.results);
      if ("error" in verdict) {
        setCheckError(verdict.error as string);
      } else {
        setCheckError(null);
        const results = r.results.map((x) => (x.status === "ran" ? { ...x, status: verdict[x.id] ? ("passed" as const) : ("wrong" as const) } : x));
        r = { ...r, results, allPassed: results.every((x) => x.status === "passed") };
      }
    }
    setRunning(null);
    if (kind === "submit" && !r.loadError) {
      setDigests(r.results.map((x) => ({ id: x.id, digest: x.digest })));
    }
    setReport(r);
    setStats((s) => ({
      runs: s.runs + (kind === "run" ? 1 : 0),
      submissions: s.submissions + (kind === "submit" ? 1 : 0),
      everRan: s.everRan || !r.loadError,
      anyLoaded: s.anyLoaded || !r.loadError,
    }));
    if (kind === "submit" && r.allPassed) setPhase("solved");
  }

  function result(solved: boolean): WorkspaceResult {
    const results = report?.results ?? [];
    return {
      solved,
      hintsUsed,
      runs: stats.runs,
      submissions: stats.submissions,
      declaredPattern: declared,
      plan: saidAloud && !plan.trim() ? "(explained out loud)" : plan,
      code,
      testsPassed: results.filter((r) => r.status === "passed").length,
      testsTotal: lastKind === "submit" ? results.length : problem.tests.length,
      lastOutcomes: results.map((r) => ({ cat: r.cat, status: r.status })),
      everRan: stats.everRan,
      onlySyntaxErrors: stats.runs + stats.submissions > 0 && !stats.anyLoaded,
      codeChanged: code.replace(/\s+/g, "") !== problem.starter.replace(/\s+/g, "") && !/^\s*def[^\n]*\n\s*(#[^\n]*\n\s*)?pass\s*$/.test(code),
      ms: Date.now() - started.current,
      resultsSummary: summarize(report),
      digests,
    };
  }

  async function askCoach() {
    if (coachBusy) return;
    setCoachBusy(true);
    const q = coachQ.trim() || "I'm stuck. Can you nudge me?";
    const r = await coachHint({
      problemId: problem.id,
      code,
      plan,
      declaredPattern: declared,
      hintsUsed,
      results: summarize(report),
      question: q,
    });
    setCoachLog((l) => [...l, { q, a: r.text, source: r.source }]);
    if (r.source === "ladder") setHintsUsed((h) => Math.min(4, h + 1));
    else if (hintsUsed === 0) setHintsUsed(1);
    setCoachQ("");
    setCoachBusy(false);
  }

  // ------------------------------------------------------------------ plan first
  if (phase === "plan") {
    const ready = declared && (plan.trim().length >= 12 || saidAloud);
    return (
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <section aria-label="Problem">
          <h2 className="text-2xl font-extrabold tracking-tight">{problem.title}</h2>
          <p className="mt-1 text-sm text-ink-2">Difficulty {problem.difficulty} of 5</p>
          <div className="sheet mt-4 px-5 py-5 text-[1.05rem]">
            <RichText text={problem.statement} />
          </div>
        </section>
        <section aria-label="Your plan" className="space-y-5">
          <div>
            <h3 className="text-lg font-bold">Plan before you code</h3>
            <p className="text-ink-2">Interviewers want to hear your approach first. It's also how Cruxle tells a wrong idea apart from a small bug.</p>
          </div>
          <div>
            <p className="mb-2 font-semibold">Which approach will you use?</p>
            <PatternPicker value={declared} onChange={setDeclared} compact />
          </div>
          <div>
            <label htmlFor="plan" className="mb-2 block font-semibold">
              Your plan, in a sentence or two
            </label>
            <textarea
              id="plan"
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              rows={4}
              placeholder="e.g. Keep a window of songs with no repeats; when a song repeats, move the left edge past its last position."
              className="w-full rounded-md border border-rule bg-white px-3 py-2.5 text-[1rem] focus:border-cobalt focus:outline-none"
            />
            <label className="mt-2 flex items-center gap-2 text-sm text-ink-2">
              <input type="checkbox" checked={saidAloud} onChange={(e) => setSaidAloud(e.target.checked)} />I explained it out loud instead
            </label>
          </div>
          <button type="button" className="btn btn-primary" disabled={!ready} onClick={() => setPhase("code")}>
            Start coding
          </button>
        </section>
      </div>
    );
  }

  // ------------------------------------------------------------------ coding
  const runBusy = running !== null;
  const passed = report?.results.filter((r) => r.status === "passed").length ?? 0;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <section aria-label="Problem" className="space-y-4 lg:max-h-[calc(100dvh-9rem)] lg:overflow-y-auto lg:pr-2">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-tight">{problem.title}</h2>
          {timerOn && !locked && (
            <span className={`font-mono text-sm ${elapsed > 600000 ? "text-amber" : "text-ink-2"}`} aria-label="Time on this problem">
              {clock(elapsed)} / 10:00
            </span>
          )}
          {locked && remainingMs !== undefined && (
            <span className={`font-mono text-sm ${remainingMs < 120000 ? "text-wrong" : "text-ink-2"}`}>{clock(remainingMs)} left</span>
          )}
        </div>
        <div className="sheet-plain px-4 py-4 text-[1rem]">
          <RichText text={problem.statement} />
        </div>
        {!locked && declared && (
          <div className="text-[0.95rem] text-ink-2">
            Your plan: <strong className="text-ink">{patternById[declared].name}</strong>
            {plan.trim() ? `: ${plan.trim()}` : ""}
          </div>
        )}

        {!locked && (
          <div className="space-y-3">
            <h3 className="font-bold">Stuck? Take the smallest nudge</h3>
            <ol className="space-y-2">
              {(problem.hints ?? []).map((h, i) => {
                const open = i < hintsUsed;
                return (
                  <li key={i} className={`rounded-md border ${open ? "border-rule bg-white" : "border-dashed border-rule"} px-3 py-2`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink-2">
                        Rung {i + 1}: {RUNG_NAMES[i]}
                      </span>
                      {!open && i === hintsUsed && (
                        <button type="button" className="text-sm font-bold text-cobalt hover:underline" onClick={() => setHintsUsed(i + 1)}>
                          Show
                        </button>
                      )}
                    </div>
                    {open && (i === 3 ? <div className="mt-2"><Pre>{h}</Pre></div> : <p className="mt-1">{h}</p>)}
                  </li>
                );
              })}
            </ol>
            <div className="rounded-md bg-cobalt-wash px-3 py-3">
              <label htmlFor="coach" className="text-sm font-bold">
                Ask the coach
              </label>
              <p className="text-sm text-ink-2">It reads your code and answers with a question, never with code.</p>
              {coachLog.map((c, i) => (
                <div key={i} className="mt-2 text-[0.95rem]">
                  <p className="text-ink-2">You: {c.q}</p>
                  <p>
                    Coach: {c.a}
                    {c.source === "ladder" && <span className="text-ink-3"> (from the hint ladder)</span>}
                  </p>
                </div>
              ))}
              <div className="mt-2 flex gap-2">
                <input
                  id="coach"
                  value={coachQ}
                  onChange={(e) => setCoachQ(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && askCoach()}
                  placeholder="Why does my loop miss the last element?"
                  className="min-w-0 flex-1 rounded-md border border-rule bg-white px-2.5 py-1.5 text-[0.95rem] focus:border-cobalt focus:outline-none"
                />
                <button type="button" className="btn btn-quiet px-3 py-1.5" onClick={askCoach} disabled={coachBusy}>
                  {coachBusy ? "Thinking" : "Ask"}
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      <section aria-label="Code" className="space-y-3">
        <CodeEditor
          value={code}
          onChange={setCode}
          blockPaste={locked}
          onBlockedPaste={() => setPasteBlocked(true)}
          readOnly={phase === "solved"}
          height="380px"
        />
        {pasteBlocked && <p className="text-sm text-wrong">Pasting is turned off during tests, so your score reflects your own work.</p>}
        <div className="flex flex-wrap items-center gap-2">
          {!locked && (
            <button type="button" className="btn btn-quiet" onClick={() => execute("run")} disabled={runBusy || phase === "solved"}>
              Run examples
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => execute("submit")} disabled={runBusy || phase === "solved"}>
            {locked ? "Run all tests" : "Submit"}
          </button>
          {phase !== "solved" && (
            <button type="button" className="ml-auto text-sm font-semibold text-ink-2 underline-offset-4 hover:underline" onClick={() => onFinish(result(false))}>
              {locked ? "Move on" : "I'm done with this one"}
            </button>
          )}
        </div>
        <div aria-live="polite" className="text-sm text-ink-2">
          {bootStatus === "booting" && !runBusy && "Starting Python in your browser. The first time takes a few seconds."}
          {runBusy && (bootStatus === "booting" ? "Starting Python..." : `Running test ${Math.min(running.done + 1, running.total)} of ${running.total}`)}
        </div>

        {report?.loadError && <LoadErrorBox err={report.loadError} />}
        {checkError && <p className="rounded-md bg-wrong-wash px-3 py-2.5 text-[0.95rem]">{checkError}</p>}
        {report && !report.loadError && (
          <div className="space-y-2">
            <p className={`font-bold ${report.allPassed ? "text-right" : "text-ink"}`}>
              {passed} of {report.results.length} {lastKind === "run" ? "examples" : "tests"} passed
            </p>
            {locked ? (
              <LockedSummary results={report.results} />
            ) : (
              <ul className="space-y-2">
                {report.results.map((r) => (
                  <TestRow key={r.id} r={r} />
                ))}
              </ul>
            )}
          </div>
        )}

        {phase === "solved" && (
          <div className="rounded-lg bg-right-wash px-4 py-4">
            <p className="text-lg font-bold">Solved{hintsUsed ? ` with ${hintsUsed} hint${hintsUsed > 1 ? "s" : ""}` : " with no hints"}.</p>
            <p className="text-ink-2">Every test passed, including the large and hidden ones.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => onFinish(result(true))}>
                {locked ? "Next" : "Continue to debrief"}
              </button>
              {!locked && problem.solution && (
                <button type="button" className="btn btn-quiet" onClick={() => setShowSolution((s) => !s)}>
                  {showSolution ? "Hide" : "Compare with"} a reference solution
                </button>
              )}
            </div>
            {showSolution && problem.solution && (
              <div className="mt-3">
                <Pre>{problem.solution}</Pre>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function LoadErrorBox({ err }: { err: LoadError }) {
  return (
    <div className="rounded-md bg-wrong-wash px-3 py-2.5">
      <p className="font-bold">{err.kind === "syntax" ? "Syntax error" : err.kind === "missing" ? "Function not found" : "Your code didn't load"}</p>
      <p className="font-mono text-sm">{err.message}</p>
    </div>
  );
}

const CAT_LABEL: Record<string, string> = {
  basic: "example",
  edge: "edge case",
  duplicates: "repeated values",
  negatives: "negative values",
  constraint: "constraint check",
  large: "large input",
};

function TestRow({ r }: { r: TestResult }) {
  const ok = r.status === "passed";
  const label = r.visible ? `Example ${r.id + 1}` : `Hidden test (${CAT_LABEL[r.cat] ?? r.cat})`;
  return (
    <li className={`rounded-md border px-3 py-2 ${ok ? "border-rule bg-white" : "border-wrong/40 bg-wrong-wash"}`}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold">{label}</span>
        <span className={ok ? "text-right" : "text-wrong"}>
          {ok ? "passed" : r.status === "timeout" ? "too slow" : r.status === "error" ? "error" : "wrong answer"}
          {r.ms !== undefined && ok && r.cat === "large" ? ` in ${Math.round(r.ms)} ms` : ""}
        </span>
      </div>
      {!ok && (
        <div className="mt-1 space-y-0.5 font-mono text-[0.82rem]">
          {r.visible && r.args && <div>input: {show(r.args)}</div>}
          {r.visible && r.expected !== undefined && <div>expected: {show(r.expected)}</div>}
          {r.got !== undefined && r.visible && <div>got: {r.got}</div>}
          {r.message && <div>{r.message}</div>}
          {!r.visible && r.status === "wrong" && r.cat !== "large" && <div className="font-sans">Fails on a {CAT_LABEL[r.cat]}. What's special about that kind of input?</div>}
          {r.stdout && <div className="text-ink-2">printed: {r.stdout.slice(0, 200)}</div>}
        </div>
      )}
    </li>
  );
}

function LockedSummary({ results }: { results: TestResult[] }) {
  const firstError = results.find((r) => r.status === "error" || r.status === "timeout");
  return (
    <div className="flex flex-wrap gap-1.5" aria-label="Test results">
      {results.map((r) => (
        <span key={r.id} className={`h-3 w-6 rounded-sm ${r.status === "passed" ? "bg-right" : "bg-wrong"}`} title={r.status} />
      ))}
      {firstError?.message && <p className="w-full font-mono text-sm">{firstError.message}</p>}
    </div>
  );
}
