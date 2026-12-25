"use client";
import { useMemo, useState } from "react";
import { bank, MISTAKE_LABELS, problemById, type Pitfall } from "@/lib/bank";
import { cruxQuestion } from "@/lib/engine/planner";
import type { WarmupItem } from "@/lib/engine/state";
import { useAnswered } from "./QuestionClock";
import { CodeText } from "./ui";

const pitfallById: Record<string, Pitfall & { problemId: string }> = Object.fromEntries(
  bank.problems.flatMap((p) => p.pitfalls.map((pf) => [pf.id, { ...pf, problemId: p.id }])),
);

export function WarmupCard({ item, onDone }: { item: WarmupItem; onDone: (correct: boolean, pick?: number) => void }) {
  const q = useMemo(() => {
    if (item.kind === "pitfall") {
      const pf = pitfallById[item.refId];
      if (!pf) return null;
      return { prompt: pf.q, options: pf.options, answer: pf.answer, why: pf.why, context: problemById[pf.problemId].title, tag: MISTAKE_LABELS[pf.mistake].label };
    }
    const p = problemById[item.refId];
    const cq = cruxQuestion(item.refId, item.id);
    return { prompt: `Which insight unlocks "${p.title}"?`, options: cq.options, answer: cq.answer, why: p.crux, context: p.title, tag: "Name the insight" };
  }, [item]);
  const [pick, setPick] = useState<number | null>(null);
  useAnswered(pick !== null);
  if (!q) {
    return (
      <button className="btn btn-primary" onClick={() => onDone(true)}>
        Skip
      </button>
    );
  }
  const answered = pick !== null;
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-2">
        {item.reason}. <span className="font-semibold text-ink">{q.tag}</span>
      </p>
      <h3 className="max-w-[60ch] text-xl font-bold leading-snug"><CodeText text={q.prompt} /></h3>
      <div className="grid gap-2">
        {q.options.map((o, i) => {
          let cls = "border-rule bg-white hover:border-ink-2";
          if (answered && i === q.answer) cls = "border-right bg-right-wash";
          else if (answered && i === pick) cls = "border-wrong bg-wrong-wash";
          else if (answered) cls = "border-rule bg-white text-ink-3";
          return (
            <button
              key={i}
              type="button"
              disabled={answered}
              onClick={() => setPick(i)}
              className={`rounded-lg border-[1.5px] px-4 py-3 text-left text-[1rem] leading-snug disabled:cursor-default ${cls}`}
            >
              <CodeText text={o} />
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="space-y-3">
          <p className={`rounded-lg px-4 py-3 ${pick === q.answer ? "bg-right-wash" : "bg-wrong-wash"}`}>
            <strong>{pick === q.answer ? "Yes." : "Not quite."}</strong> <CodeText text={q.why} />
          </p>
          <button type="button" className="btn btn-primary" onClick={() => onDone(pick === q.answer, pick ?? undefined)} autoFocus>
            Next
          </button>
        </div>
      )}
    </div>
  );
}
