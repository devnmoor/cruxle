"use client";
/**
 * The step-by-step explanation: the question and your answer, the reasoning in
 * four steps (with the running-time arithmetic written out), the reference
 * solution run line by line on a small example, and the takeaway.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { GlossaryText } from "@/components/Glossary";
import { RichText } from "@/components/ui";
import type { Explanation, ReasonStep } from "@/lib/engine/explain";
import { fmtV, replay, type Walkthrough, type WItem, type WStep } from "@/lib/walkthrough";
import { StateView } from "./StateView";

const VERDICT: Record<string, { text: string; cls: string }> = {
  best: { text: "Best fit", cls: "bg-right text-white" },
  ok: { text: "Works", cls: "bg-right-wash text-right" },
  slow: { text: "Too slow", cls: "bg-amber-wash text-amber" },
  no: { text: "Won't work", cls: "bg-wrong-wash text-wrong" },
};

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Num({ n }: { n: number }) {
  return <span className="mr-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-ink px-1.5 text-[0.8rem] font-bold text-white">{n}</span>;
}

export function QuestionBlock({ ex }: { ex: Explanation }) {
  return (
    <section aria-labelledby="q-head" className="space-y-3">
      <h2 id="q-head" className="text-xl font-extrabold tracking-tight">
        The question
      </h2>
      <div className="sheet px-5 py-4">
        <p className="mb-1 text-sm font-semibold text-ink-2">{ex.problem.title}</p>
        <RichText text={ex.problem.statement} terms className="text-[1rem] leading-relaxed" />
      </div>
      {ex.ref.kind !== "code" && (
        <p className="max-w-[64ch] text-[1.08rem] font-bold leading-snug">
          <GlossaryText text={ex.question} />
        </p>
      )}
      {ex.choices && (
        <ul className="grid gap-2">
          {ex.choices.map((c, i) => {
            const mine = i === ex.picked;
            return (
              <li
                key={i}
                className={`rounded-lg border-[1.5px] px-4 py-3 ${c.right ? "border-right bg-right-wash" : mine ? "border-wrong bg-wrong-wash" : "border-rule bg-white text-ink-2"}`}
              >
                <div className="flex items-start gap-2">
                  <span aria-hidden className={`mt-0.5 font-bold ${c.right ? "text-right" : mine ? "text-wrong" : "text-ink-3"}`}>
                    {c.right ? "✓" : mine ? "✗" : "·"}
                  </span>
                  <div className="min-w-0">
                    <p className={c.right || mine ? "font-semibold text-ink" : ""}>
                      {c.text}
                      {mine && <span className="ml-2 rounded-full bg-wrong px-2 py-0.5 text-xs font-bold text-white">Your answer</span>}
                      {c.right && <span className="sr-only"> (right answer)</span>}
                    </p>
                    {(mine || c.right) && c.fb && <p className="mt-1 text-[0.95rem] text-ink-2">{c.fb}</p>}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {ex.ref.kind === "code" && ex.whyWrong && (
        <p className="rounded-lg bg-wrong-wash px-4 py-3">
          <strong>Where it broke:</strong> {ex.whyWrong}
        </p>
      )}
      {(ex.ref.kind === "pf" || ex.ref.kind === "crux") && (
        <p className="rounded-lg bg-right-wash px-4 py-3">
          <strong>Why that's the answer:</strong> {ex.whyRight}
          {ex.whyWrong ? ` ${ex.whyWrong}` : ""}
        </p>
      )}
    </section>
  );
}

function ReasonCard({ r, n }: { r: ReasonStep; n: number }) {
  return (
    <li className={`rounded-lg border-[1.5px] bg-white px-5 py-4 ${r.focus ? "border-cobalt shadow-[0_0_0_3px_var(--color-cobalt-wash)]" : "border-rule"}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="flex items-center text-lg font-extrabold">
          <Num n={n} />
          {r.label}
        </h3>
        {r.focus && <span className="rounded-full bg-cobalt px-2 py-0.5 text-xs font-bold text-white">The step this question is about</span>}
      </div>
      <p className="mt-1 text-ink-2">
        <GlossaryText text={r.question} />
      </p>
      {r.kind !== "budget" && (
        <p className="mt-2 font-semibold">
          <span className="text-right">✓</span> {r.answer}
        </p>
      )}
      {r.kind !== "budget" && r.kind !== "tool" && <p className="mt-1 text-[0.97rem]">{capitalize(r.why.replace(/^Right[.:]\s*/, ""))}</p>}
      {r.kind === "brute" && r.math?.[0] && (
        <p className="mt-2 rounded-md bg-[#eef1f6] px-3 py-2 font-mono text-[0.85rem]">
          {r.math[0].label}: {r.math[0].work} ≈ {r.math[0].time.replace(/^about /, "")}
          {r.math[0].fits ? " (fits)" : " (too slow)"}
        </p>
      )}
      {r.kind === "budget" && r.math && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left text-[0.92rem]">
            <thead>
              <tr className="text-ink-2">
                <th className="py-1 pr-3 font-semibold">Running time</th>
                <th className="py-1 pr-3 font-semibold">Steps at this n</th>
                <th className="py-1 pr-3 font-semibold">Time</th>
                <th className="py-1 font-semibold">Fits?</th>
              </tr>
            </thead>
            <tbody>
              {r.math.map((m) => (
                <tr key={m.label} className={`border-t border-rule ${m.answer ? "bg-right-wash font-semibold" : ""}`}>
                  <td className="py-1.5 pr-3 font-mono">{m.label}</td>
                  <td className="py-1.5 pr-3 font-mono text-[0.85rem]">{m.work}</td>
                  <td className="py-1.5 pr-3">{m.time}</td>
                  <td className="py-1.5">{m.fits ? <span className="text-right">✓ yes</span> : <span className="text-wrong">✗ no</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[0.95rem]">{r.why}</p>
          <p className="mt-1 text-sm text-ink-2">Rule of thumb: about 100 million simple steps per second. The answer is the slowest running time that still fits.</p>
        </div>
      )}
      {r.kind === "tool" && r.compare && (
        <ul className="mt-3 space-y-2">
          {r.compare.map((c, i) => (
            <li key={i} className="rounded-md border border-rule px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                {c.verdict && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${VERDICT[c.verdict].cls}`}>{VERDICT[c.verdict].text}</span>}
                <span className="font-semibold">{c.text}</span>
                {c.cost && <span className="font-mono text-sm text-ink-2">{c.cost}</span>}
              </div>
              <p className="mt-0.5 text-[0.93rem] text-ink-2">{c.fb}</p>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function Reasoning({ ex }: { ex: Explanation }) {
  if (!ex.reasoning.length) return null;
  return (
    <section aria-labelledby="r-head" className="space-y-3">
      <h2 id="r-head" className="text-xl font-extrabold tracking-tight">
        Reason it out, step by step
      </h2>
      <p className="max-w-[64ch] text-ink-2">The four steps a strong candidate says out loud, with the arithmetic behind the running times.</p>
      <ol className="space-y-3">
        {ex.reasoning.map((r, i) => (
          <ReasonCard key={r.kind} r={r} n={i + 1} />
        ))}
      </ol>
    </section>
  );
}

// ------------------------------------------------------------------ the code run

function Calc({ it }: { it: WItem }) {
  if (it.t === "rows") return <RowsTable it={it} />;
  if (it.t !== "step") return null;
  const clauses = it.test?.clauses;
  const stages = it.test?.stages ?? it.stages;
  return (
    <div className="space-y-1.5">
      {clauses && (
        <ul className="space-y-0.5 font-mono text-[0.85rem]">
          {clauses.map((c, i) => (
            <li key={i}>
              <span className={c.ok ? "text-right" : "text-wrong"}>{c.ok ? "✓" : "✗"}</span> {c.src}
              {c.sub !== c.src && <span className="text-ink-2"> → {c.sub}</span>}
            </li>
          ))}
          {!!it.test?.skipped && <li className="text-ink-3">(the rest isn't checked: {it.test.join === "and" ? "and" : "or"} stops early)</li>}
        </ul>
      )}
      {!clauses && stages && stages.length > 1 && (
        <p className="overflow-x-auto whitespace-nowrap font-mono text-[0.85rem]">
          {stages.map((s, i) => (
            <span key={i}>
              {i > 0 && <span className="px-1.5 text-ink-3">→</span>}
              <span className={i === stages.length - 1 ? "rounded bg-marker px-1 font-bold" : ""}>{s}</span>
            </span>
          ))}
        </p>
      )}
      {it.items && (
        <table className="text-left font-mono text-[0.82rem]">
          <tbody>
            {it.items.map((row, i) =>
              row.more ? (
                <tr key={i}>
                  <td className="text-ink-3">… {row.more} more</td>
                </tr>
              ) : (
                <tr key={i} className="border-t border-rule">
                  <td className="py-0.5 pr-3 text-ink-2">{row.bind}</td>
                  <td className="py-0.5">{row.skip ? <span className="text-ink-3">skipped: {row.skip} is false</span> : (row.stages ?? []).join(" → ")}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}

function RowsTable({ it }: { it: Extract<WItem, { t: "rows" }> }) {
  return (
    <div className="overflow-x-auto">
      <table className="text-left font-mono text-[0.82rem]">
        <thead>
          <tr className="text-ink-2">
            <th className="pr-3 font-semibold">round</th>
            {it.cols.map((c) => (
              <th key={c} className="pr-3 font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {it.rows.map((r, i) => (
            <tr key={i} className="border-t border-rule">
              <td className="py-0.5 pr-3 text-ink-3">{i + 1}</td>
              {r.map((v, j) => (
                <td key={j} className="py-0.5 pr-3">
                  {fmtV(v, 40)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function stepLabel(it: WItem): string {
  if (it.t === "step") return `Line ${it.line}`;
  if (it.t === "rows") return `Lines from ${it.line}, repeated`;
  if (it.t === "call") return `Call ${it.fn}()`;
  return "";
}

function Narration({ it }: { it: WItem }) {
  if (it.t === "step") {
    return (
      <div className="space-y-1.5">
        {it.note && <p className="text-[1.05rem] font-semibold leading-snug">{it.note}</p>}
        <p className={it.note ? "text-ink-2" : "text-[1.02rem]"}>{it.say}</p>
        <Calc it={it} />
      </div>
    );
  }
  if (it.t === "rows") {
    return (
      <div className="space-y-1.5">
        <p className="text-[1.02rem]">{it.say}</p>
        <RowsTable it={it} />
      </div>
    );
  }
  if (it.t === "call") return <p className="text-[1.02rem]">{it.say}</p>;
  return null;
}

export function CodePanel({ code, line, ran }: { code: string; line?: number; ran?: Set<number> }) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = ref.current?.querySelector<HTMLElement>("[data-current]");
    const box = ref.current?.parentElement;
    if (el && box) {
      const top = el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
      box.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    }
  }, [line]);
  return (
    <div className="max-h-[22rem] overflow-auto rounded-md bg-[#eef1f6] py-2">
      <ol ref={ref} className="font-mono text-[0.82rem] leading-[1.6]">
        {code.split("\n").map((ln, i) => {
          const n = i + 1;
          const cur = n === line;
          return (
            <li key={i} data-current={cur || undefined} className={`flex whitespace-pre pr-3 ${cur ? "bg-marker" : ""}`} aria-current={cur ? "step" : undefined}>
              <span className={`w-9 shrink-0 select-none pr-2 text-end ${cur ? "font-bold text-ink" : ran?.has(n) ? "text-ink-2" : "text-ink-3"}`}>{n}</span>
              <span className={cur ? "font-bold" : ""}>{ln || " "}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Steps through the run: code with the current line, what it computed, and every variable. */
export function TraceStepper({ w }: { w: Walkthrough }) {
  const states = useMemo(() => replay(w), [w]);
  const idx = useMemo(() => w.items.map((it, i) => (it.t === "step" || it.t === "rows" || it.t === "call" ? i : -1)).filter((i) => i >= 0), [w]);
  const [k, setK] = useState(0);
  const i = idx[k];
  const it = w.items[i];
  const line = it.t === "step" || it.t === "rows" ? it.line : undefined;
  const ran = useMemo(() => new Set(idx.slice(0, k + 1).map((j) => (w.items[j] as WStep).line).filter(Boolean)), [idx, k, w]);
  const go = (d: number) => setK((x) => Math.max(0, Math.min(idx.length - 1, x + d)));
  return (
    <div
      className="space-y-4"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      aria-label="Step through the code. Use the left and right arrow keys."
    >
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-quiet px-3 py-2" onClick={() => go(-1)} disabled={k === 0} aria-label="Previous step">
          ←
        </button>
        <button type="button" className="btn btn-primary px-4 py-2" onClick={() => go(1)} disabled={k === idx.length - 1}>
          {k === 0 ? "Step through it" : "Next step"} →
        </button>
        <span className="font-mono text-sm text-ink-2" aria-live="polite">
          Step {k + 1} of {idx.length}
        </span>
        <input
          type="range"
          min={0}
          max={idx.length - 1}
          value={k}
          onChange={(e) => setK(Number(e.target.value))}
          className="ml-auto w-full accent-[var(--color-cobalt)] sm:w-48"
          aria-label="Jump to step"
        />
      </div>
      <div className="rounded-lg border-l-[3px] border-cobalt bg-white px-4 py-3" aria-live="polite">
        <p className="mb-1 font-mono text-xs uppercase tracking-wide text-ink-3">{stepLabel(it)}</p>
        <Narration it={it} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CodePanel code={w.code} line={line} ran={ran} />
        <div className="rounded-md border border-rule bg-white px-4 py-3">
          <p className="mb-2 text-sm font-semibold text-ink-2">Variables after this step</p>
          <StateView w={w} stack={states[i]} />
        </div>
      </div>
    </div>
  );
}

/** Every step as text: for reading straight through, printing, or the notebook. */
export function TraceList({ w }: { w: Walkthrough }) {
  const lines = w.code.split("\n");
  let n = 0;
  return (
    <ol className="space-y-2.5">
      {w.items.map((it, i) => {
        if (it.t === "enter" || it.t === "exit") {
          if (it.d === 0) return null;
          return (
            <li key={i} className="pl-9 text-sm font-semibold text-ink-2">
              {it.t === "enter" ? `Inside ${it.fn}():` : `${it.fn}() returns ${fmtV(it.value, 40)}.`}
            </li>
          );
        }
        n += 1;
        const code = it.t === "step" || it.t === "rows" ? lines[it.line - 1]?.trim() : undefined;
        return (
          <li key={i} className={`flex gap-2 ${it.d > 0 ? "pl-6" : ""}`}>
            <span className="w-7 shrink-0 pt-0.5 text-end font-mono text-sm text-ink-3">{n}.</span>
            <div className="min-w-0 flex-1 space-y-1">
              {code && (
                <p className="font-mono text-[0.82rem] text-ink-2">
                  <span className="text-ink-3">line {(it as WStep).line}:</span> {code}
                </p>
              )}
              <Narration it={it} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function CodeRun({ w, loading }: { w: Walkthrough | null; loading?: boolean }) {
  return (
    <section aria-labelledby="run-head" className="space-y-3">
      <h2 id="run-head" className="text-xl font-extrabold tracking-tight">
        Watch the solution run
      </h2>
      {!w ? (
        <p className="text-ink-2">{loading ? "Loading the walkthrough..." : "No walkthrough for this problem yet."}</p>
      ) : (
        <>
          <p className="max-w-[64ch] text-ink-2">
            The reference solution on a small example, <code className="rounded bg-[#eef1f6] px-1 font-mono text-[0.9em]">{w.example}</code>. Every line it runs, with the numbers. It returns{" "}
            <code className="rounded bg-[#eef1f6] px-1 font-mono text-[0.9em]">{w.resultText}</code>.
          </p>
          <TraceStepper w={w} />
          <details className="print-open rounded-lg border border-rule bg-white px-4 py-3">
            <summary className="cursor-pointer font-semibold text-cobalt">Read all {w.items.filter((x) => x.t === "step" || x.t === "rows" || x.t === "call").length} steps as text</summary>
            <div className="mt-3">
              <TraceList w={w} />
            </div>
          </details>
        </>
      )}
    </section>
  );
}

export function Takeaway({ ex }: { ex: Explanation }) {
  return (
    <section aria-labelledby="t-head" className="space-y-2 rounded-lg bg-right-wash px-5 py-4">
      <h2 id="t-head" className="text-xl font-extrabold tracking-tight">
        The takeaway
      </h2>
      <p className="text-[1.05rem]">{ex.crux}</p>
      {ex.advice && (
        <p className="text-ink-2">
          <strong className="text-ink">{ex.advice.title}.</strong> {ex.advice.text}
        </p>
      )}
    </section>
  );
}

export function StepByStep({ ex, w, loading }: { ex: Explanation; w: Walkthrough | null; loading?: boolean }) {
  return (
    <div className="space-y-10">
      <QuestionBlock ex={ex} />
      <Reasoning ex={ex} />
      <CodeRun w={w} loading={loading} />
      <Takeaway ex={ex} />
    </div>
  );
}
