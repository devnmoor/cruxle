"use client";
/**
 * One question, explained: a step-by-step view and a video, with the actions
 * around them (save to the notebook, try it again, mark it as understood).
 */
import { CodeText } from "@/components/ui";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ThinkingPath } from "@/components/ThinkingPath";
import { patternById, STEP_LABELS } from "@/lib/bank";
import { explain } from "@/lib/engine/explain";
import { explainContextFor, mistakeLog, parseKey, pitfallById } from "@/lib/engine/mistakes";
import { cruxQuestion } from "@/lib/engine/planner";
import { applyReviewAnswer, inNotebook, saveToNotebook, setCleared } from "@/lib/engine/state";
import { updateLearner, useLearner } from "@/lib/store";
import { loadWalkthrough, type Walkthrough } from "@/lib/walkthrough";
import { StepByStep } from "./StepByStep";
import { VideoPlayer } from "./VideoPlayer";

export type ExplainView = "steps" | "video";

function useWalkthrough(problemId: string | undefined) {
  const [state, setState] = useState<{ id?: string; w: Walkthrough | null }>({ w: null });
  useEffect(() => {
    if (!problemId) return;
    let live = true;
    loadWalkthrough(problemId).then((w) => live && setState({ id: problemId, w }));
    return () => {
      live = false;
    };
  }, [problemId]);
  return { w: state.id === problemId ? state.w : null, loading: state.id !== problemId };
}

export function Explanation({ qkey, view: initial = "steps", compact = false }: { qkey: string; view?: ExplainView; compact?: boolean }) {
  const learner = useLearner();
  const ctx = useMemo(() => explainContextFor(learner, qkey), [learner, qkey]);
  // Keyed on the values, so unrelated progress changes don't rebuild the video mid-play.
  const ex = useMemo(() => explain(qkey, ctx), [qkey, ctx.pick, ctx.seed, ctx.mistake, ctx.testsPassed, ctx.testsTotal]);
  const { w, loading } = useWalkthrough(ex?.problem.id);
  const [view, setView] = useState<ExplainView>(initial);
  const [retry, setRetry] = useState(false);
  const entry = useMemo(() => mistakeLog(learner).find((e) => e.key === qkey), [learner, qkey]);
  const saved = inNotebook(learner, qkey);

  if (!ex) return <p className="text-ink-2">This question isn't in the current problem bank.</p>;

  const fileName = `cruxle-${ex.problem.id}-${ex.ref.kind === "step" ? ex.ref.step : ex.ref.kind}`.replace(/[^a-z0-9-]/gi, "-");

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full px-2.5 py-0.5 font-bold text-white" style={{ background: patternById[ex.problem.pattern].color }}>
            {patternById[ex.problem.pattern].name}
          </span>
          <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold ring-1 ring-rule">{ex.label}</span>
          {entry && (
            <span className={`rounded-full px-2.5 py-0.5 font-semibold ${entry.status === "open" ? "bg-wrong-wash text-wrong" : "bg-right-wash text-right"}`}>
              {entry.status === "open" ? `Missed ${entry.misses === 1 ? "once" : `${entry.misses} times`}` : entry.status === "fixed" ? "Fixed: you got it right since" : "Marked as understood"}
            </span>
          )}
        </div>
        {!compact && (
          <h1 className="text-3xl font-extrabold tracking-tight">
            {ex.problem.title}
            <span className="font-normal text-ink-2">: {ex.ref.kind === "step" ? `the ${STEP_LABELS[ex.ref.step!].label.toLowerCase()} step` : ex.label.toLowerCase()}</span>
          </h1>
        )}
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            className={`btn ${saved ? "btn-quiet" : "btn-primary"} px-4 py-2`}
            onClick={() => updateLearner((s) => saveToNotebook(s, qkey, new Date(), ctx.pick))}
            disabled={saved}
          >
            {saved ? "Saved in your notebook" : "Save to notebook"}
          </button>
          {saved && (
            <Link href={`/notebook#${encodeURIComponent(qkey)}`} className="btn btn-quiet px-4 py-2">
              Open notebook
            </Link>
          )}
          {ex.ref.kind !== "code" && (
            <button type="button" className="btn btn-quiet px-4 py-2" onClick={() => setRetry((x) => !x)} aria-expanded={retry}>
              {retry ? "Close" : "Try it again"}
            </button>
          )}
          {entry && entry.status === "open" && (
            <button type="button" className="btn btn-quiet px-4 py-2" onClick={() => updateLearner((s) => setCleared(s, qkey, true, new Date()))}>
              I've got it now
            </button>
          )}
          {entry && entry.status === "cleared" && (
            <button type="button" className="btn btn-quiet px-4 py-2" onClick={() => updateLearner((s) => setCleared(s, qkey, false, new Date()))}>
              Keep it open
            </button>
          )}
        </div>
      </header>

      {retry && <Retry qkey={qkey} onDone={() => setRetry(false)} />}

      <div role="tablist" aria-label="Explanation format" className="flex gap-1 border-b border-rule">
        {(
          [
            ["steps", "Step by step"],
            ["video", "Video"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={view === id}
            aria-controls={`panel-${id}`}
            onClick={() => setView(id)}
            className={`-mb-px border-b-[3px] px-4 py-2 font-bold ${view === id ? "border-cobalt text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${view}`} aria-labelledby={`tab-${view}`}>
        {view === "steps" ? (
          <StepByStep ex={ex} w={w} loading={loading} />
        ) : loading ? (
          <p className="text-ink-2">Loading the video...</p>
        ) : (
          <VideoPlayer ex={ex} w={w} fileName={fileName} />
        )}
      </div>
    </div>
  );
}

/** Answer the question again. Retries are logged apart from practice, so they fix the mistake without inflating skill estimates. */
export function Retry({ qkey, onDone }: { qkey: string; onDone: () => void }) {
  const ref = parseKey(qkey);
  const [seed] = useState(() => `review-${Date.now()}`);
  const [pick, setPick] = useState<number | null>(null);
  if (!ref) return null;
  const record = (p: number, correct: boolean) => updateLearner((s) => applyReviewAnswer(s, { key: qkey, pick: p, correct, at: new Date().toISOString() }));

  if (ref.kind === "step") {
    const p = (() => {
      const pr = explain(qkey)!.problem;
      return { pr, step: pr.path!.steps.find((s) => s.kind === ref.step)! };
    })();
    return (
      <section className="rounded-lg border-[1.5px] border-cobalt bg-white px-5 py-5" aria-label="Try it again">
        <ThinkingPath
          id={`retry-${qkey}`}
          statement={p.pr.statement}
          steps={[p.step]}
          doneLabel="Done"
          header={<p className="font-bold">Try it again. Your first pick counts.</p>}
          onStep={(a) => record(a.firstPick, a.tries === 1)}
          onDone={onDone}
        />
      </section>
    );
  }

  let q: { prompt: string; options: string[]; answer: number; why: string };
  if (ref.kind === "pf") {
    const pf = pitfallById[ref.pitfallId!];
    q = { prompt: pf.q, options: pf.options, answer: pf.answer, why: pf.why };
  } else if (ref.kind === "crux") {
    const cq = cruxQuestion(ref.problemId, seed);
    q = { prompt: explain(qkey)!.question, options: cq.options, answer: cq.answer, why: explain(qkey)!.crux };
  } else {
    return null;
  }
  return (
    <section className="space-y-3 rounded-lg border-[1.5px] border-cobalt bg-white px-5 py-5" aria-label="Try it again">
      <p className="font-bold">Try it again. Your first pick counts.</p>
      <h3 className="max-w-[60ch] text-lg font-bold leading-snug"><CodeText text={q.prompt} /></h3>
      <div className="grid gap-2">
        {q.options.map((o, i) => {
          const answered = pick !== null;
          let cls = "border-rule bg-white hover:border-ink-2";
          if (answered && i === q.answer) cls = "border-right bg-right-wash";
          else if (answered && i === pick) cls = "border-wrong bg-wrong-wash";
          else if (answered) cls = "border-rule bg-white text-ink-3";
          return (
            <button
              key={i}
              type="button"
              disabled={answered}
              onClick={() => {
                setPick(i);
                record(i, i === q.answer);
              }}
              className={`rounded-lg border-[1.5px] px-4 py-3 text-left leading-snug disabled:cursor-default ${cls}`}
            >
              {o}
            </button>
          );
        })}
      </div>
      {pick !== null && (
        <div className="space-y-3">
          <p className={`rounded-lg px-4 py-3 ${pick === q.answer ? "bg-right-wash" : "bg-wrong-wash"}`}>
            <strong>{pick === q.answer ? "Yes." : "Not quite."}</strong> {q.why}
          </p>
          <button type="button" className="btn btn-primary" onClick={onDone}>
            Done
          </button>
        </div>
      )}
    </section>
  );
}
