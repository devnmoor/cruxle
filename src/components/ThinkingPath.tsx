"use client";
/**
 * The thinking path: brute force, budget, bottleneck, tool.
 *
 * learn mode: every option explains itself; a wrong pick shows why and you try
 *   again; once the tool step is right, every approach is shown with its verdict
 *   and running time, because several can be right.
 * test mode: one pick per step, no feedback (baseline, final, check-ins).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { STEP_LABELS, type PathOption, type PathStep, type StepKind, type Verdict } from "@/lib/bank";
import { termsIn } from "@/lib/glossary";
import { GlossaryText, TermChips } from "./Glossary";
import { useAnswered, useQuestionNow } from "./QuestionClock";
import { RichText } from "./ui";

/** A step as the browser may see it: in server tests only the option texts arrive. */
export type PathStepView = Omit<PathStep, "options"> & { options: (Pick<PathOption, "text"> & Partial<PathOption>)[] };

export interface PathAnswer {
  step: StepKind;
  tries: number;
  firstPick: number;
  picks: number[];
  verdict?: Verdict;
  ms: number;
}

const VERDICT_ORDER: Verdict[] = ["best", "ok", "slow", "no"];

const VERDICT_LABEL: Record<Verdict, { text: string; cls: string }> = {
  best: { text: "Best fit", cls: "bg-right text-white" },
  ok: { text: "Works", cls: "bg-right-wash text-right" },
  slow: { text: "Too slow", cls: "bg-amber-wash text-amber" },
  no: { text: "Won't work", cls: "bg-wrong-wash text-wrong" },
};

export function ThinkingPath({
  id,
  title,
  statement,
  steps,
  mode = "learn",
  onDone,
  onStep,
  doneLabel = "Done",
  header,
}: {
  id: string;
  title?: string;
  statement: string;
  steps: PathStepView[];
  mode?: "learn" | "test";
  onDone: (answers: PathAnswer[]) => void;
  onStep?: (answer: PathAnswer) => void;
  doneLabel?: string;
  header?: React.ReactNode;
}) {
  const now = useQuestionNow();
  const [si, setSi] = useState(0);
  const [picks, setPicks] = useState<number[]>([]);
  const answers = useRef<PathAnswer[]>([]);
  const stepStart = useRef(0);
  const firstMs = useRef(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const stepRef = useRef<HTMLElement>(null);
  const compareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSi(0);
    setPicks([]);
    answers.current = [];
    stepStart.current = now();
  }, [id, now]);

  const step = steps[si];
  // Terms in the prompt are already tappable inline; the chip row covers the options.
  const promptTerms = useMemo(() => termsIn(step.prompt).map((t) => t.id), [step.prompt]);
  const optionTexts = useMemo(() => step.options.map((o) => o.text), [step.options]);
  const compared = useMemo(
    () => [...step.options].sort((a, b) => VERDICT_ORDER.indexOf(a.verdict ?? "no") - VERDICT_ORDER.indexOf(b.verdict ?? "no")),
    [step.options],
  );
  const solvedAt = picks.findIndex((p) => step.options[p]?.ok);
  const solved = solvedAt >= 0;
  useAnswered(solved, si);
  const last = picks.length ? picks[picks.length - 1] : null;

  useEffect(() => {
    if (!solved) return;
    nextRef.current?.focus({ preventScroll: true });
    // Show the feedback: the comparison's start for the tool step, otherwise down to the button.
    (compareRef.current ?? nextRef.current)?.scrollIntoView({ block: "nearest" });
  }, [solved]);

  // On a new step, bring its question into view if it scrolled off the top (phones, long reveals).
  useEffect(() => {
    const el = stepRef.current;
    if (si > 0 && el && el.getBoundingClientRect().top < 64) el.scrollIntoView({ block: "start" });
  }, [si]);

  function record(finalPicks: number[]): PathAnswer {
    const first = finalPicks[0];
    const okAt = finalPicks.findIndex((p) => step.options[p]?.ok);
    return {
      step: step.kind,
      tries: mode === "test" ? (step.options[first]?.ok ? 1 : 2) : okAt + 1,
      firstPick: first,
      picks: finalPicks,
      verdict: step.kind === "tool" ? step.options[first]?.verdict : undefined,
      ms: firstMs.current,
    };
  }

  function advance(answer: PathAnswer) {
    answers.current = [...answers.current, answer];
    onStep?.(answer);
    if (si + 1 < steps.length) {
      setSi(si + 1);
      setPicks([]);
      stepStart.current = now();
    } else {
      onDone(answers.current);
    }
  }

  function pick(i: number) {
    if (solved || picks.includes(i)) return;
    if (picks.length === 0) firstMs.current = Math.round(now() - stepStart.current);
    const next = [...picks, i];
    if (mode === "test") {
      advance(record(next));
      return;
    }
    setPicks(next);
  }

  return (
    <div className="space-y-5">
      {header}
      <div className="sheet px-5 py-5 sm:px-6">
        {title && <h3 className="mb-2 text-lg font-extrabold tracking-tight">{title}</h3>}
        <RichText text={statement} terms className="text-[1.08rem] leading-relaxed" />
      </div>

      <ol className="flex gap-1.5" aria-label="Thinking steps">
        {steps.map((st, i) => (
          <li key={st.kind} className="min-w-0 flex-1" aria-current={i === si ? "step" : undefined}>
            <div className={`h-1.5 rounded-full ${i < si ? "bg-ink" : i === si ? "bg-cobalt" : "bg-grid"}`} />
            <div className={`mt-1 truncate text-[0.8rem] ${i === si ? "font-bold text-ink" : "text-ink-2"}`}>{STEP_LABELS[st.kind].label}</div>
          </li>
        ))}
      </ol>

      <section ref={stepRef} aria-live="polite" className="scroll-mt-20 space-y-3">
        <h4 className="max-w-[62ch] text-[1.15rem] font-bold leading-snug">
          <GlossaryText text={step.prompt} />
        </h4>
        {step.note && <p className="text-sm text-ink-2">{step.note}</p>}

        <div className="grid gap-2" role="radiogroup" aria-label={STEP_LABELS[step.kind].label}>
          {step.options.map((o, i) => {
            const tried = picks.includes(i);
            let cls = "border-rule bg-white hover:border-ink-2";
            if (mode === "learn" && tried) cls = o.ok ? "border-right bg-right-wash" : "border-wrong bg-wrong-wash";
            else if (mode === "learn" && solved) cls = "border-rule bg-white text-ink-2";
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={tried}
                disabled={solved || (mode === "learn" && tried)}
                onClick={() => pick(i)}
                className={`rounded-lg border-[1.5px] px-4 py-3 text-left text-[1rem] leading-snug disabled:cursor-default ${cls}`}
              >
                {o.text}
              </button>
            );
          })}
        </div>
        <TermChips texts={optionTexts} exclude={promptTerms} />

        {mode === "learn" && last !== null && !solved && (
          <p className="rounded-lg bg-wrong-wash px-4 py-3">
            <strong>Not quite.</strong> {step.options[last].fb} Try another.
          </p>
        )}

        {mode === "learn" && solved && step.kind !== "tool" && (
          <p className="rounded-lg bg-right-wash px-4 py-3">
            {picks.length > 1 ? <strong>Got it. </strong> : null}
            {step.options[picks[solvedAt]].fb}
          </p>
        )}

        {mode === "learn" && solved && step.kind === "tool" && (
          <div ref={compareRef} className="scroll-mt-20 space-y-2">
            <p className="font-bold">
              {step.options[picks[solvedAt]].best ? "That's the best fit." : "That works."} Here's how every approach compares:
            </p>
            <ul className="space-y-2">
              {compared.map((o, i) => (
                <li key={i} className="rounded-lg border border-rule bg-white px-4 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {o.verdict && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${VERDICT_LABEL[o.verdict].cls}`}>{VERDICT_LABEL[o.verdict].text}</span>}
                    <span className="font-semibold">{o.text}</span>
                    {o.cost && <span className="font-mono text-sm text-ink-2">{o.cost}</span>}
                  </div>
                  <p className="mt-1 text-[0.95rem] text-ink-2">{o.fb}</p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {mode === "learn" && solved && (
          <button ref={nextRef} type="button" className="btn btn-primary" onClick={() => advance(record(picks))}>
            {si + 1 < steps.length ? "Next step" : doneLabel}
          </button>
        )}
      </section>
    </div>
  );
}
