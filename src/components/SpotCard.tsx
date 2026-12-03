"use client";
/**
 * Spot the pattern: read an unlabeled problem, pick the approach, then tap the
 * detail that gave it away. In "learn" mode the clue gets the highlighter and
 * the reasoning is shown; in "test" mode nothing is revealed.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { patternById, type PatternId, type SpotItem } from "@/lib/bank";
import { PatternPicker } from "./PatternPicker";

/**
 * What the card needs to show an item. Practice items carry their answer
 * (pattern + clue); server-graded test items only carry tappable phrases.
 */
export type SpotView = Pick<SpotItem, "id" | "statement"> &
  Partial<Pick<SpotItem, "pattern" | "clue" | "decoys" | "why">> & { phrases?: string[] };

export interface SpotResult {
  itemId: string;
  pattern: PatternId | null; // null when the answer is only known to the server
  chosen: PatternId;
  cluePicked: string;
  clueCorrect: boolean;
  ms: number;
}

type Segment = { text: string; phrase?: string };

function segments(statement: string, phrases: string[]): Segment[] {
  const marks: { start: number; end: number; phrase: string }[] = [];
  for (const phrase of phrases) {
    let from = 0;
    while (from < statement.length) {
      const i = statement.indexOf(phrase, from);
      if (i < 0) break;
      if (!marks.some((m) => i < m.end && i + phrase.length > m.start)) {
        marks.push({ start: i, end: i + phrase.length, phrase });
        break;
      }
      from = i + 1;
    }
  }
  marks.sort((a, b) => a.start - b.start);
  const out: Segment[] = [];
  let pos = 0;
  for (const m of marks) {
    if (m.start > pos) out.push({ text: statement.slice(pos, m.start) });
    out.push({ text: statement.slice(m.start, m.end), phrase: m.phrase });
    pos = m.end;
  }
  if (pos < statement.length) out.push({ text: statement.slice(pos) });
  return out;
}

export function SpotCard({
  item,
  mode = "learn",
  index,
  total,
  onDone,
  nextLabel = "Next",
}: {
  item: SpotView;
  mode?: "learn" | "test";
  index?: number;
  total?: number;
  onDone: (r: SpotResult) => void;
  nextLabel?: string;
}) {
  const [chosen, setChosen] = useState<PatternId | null>(null);
  const [clue, setClue] = useState<string | null>(null);
  const [ms, setMs] = useState(0);
  const started = useRef<number>(0);
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    started.current = performance.now();
    setChosen(null);
    setClue(null);
  }, [item.id]);

  const phrases = useMemo(() => item.phrases ?? [item.clue!, ...(item.decoys ?? [])], [item]);
  const segs = useMemo(() => segments(item.statement, phrases), [item.statement, phrases]);
  const revealed = mode === "learn" && clue !== null && !!item.pattern;
  const result: SpotResult | null =
    chosen && clue !== null
      ? { itemId: item.id, pattern: item.pattern ?? null, chosen, cluePicked: clue, clueCorrect: !!item.clue && clue === item.clue, ms }
      : null;

  useEffect(() => {
    if (revealed) nextRef.current?.focus();
  }, [revealed]);

  function pickPattern(p: PatternId) {
    if (chosen) return;
    setMs(Math.round(performance.now() - started.current));
    setChosen(p);
  }

  function pickClue(phrase: string) {
    if (!chosen || clue !== null) return;
    setClue(phrase);
    if (mode === "test") {
      onDone({ itemId: item.id, pattern: item.pattern ?? null, chosen, cluePicked: phrase, clueCorrect: !!item.clue && phrase === item.clue, ms });
    }
  }

  const right = chosen === item.pattern;
  return (
    <div className="space-y-5">
      {index !== undefined && total !== undefined && (
        <div className="flex items-center gap-3 text-sm text-ink-2">
          <span className="font-semibold text-ink">
            Problem {index + 1} of {total}
          </span>
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className={`h-1.5 w-5 rounded-full ${i < index ? "bg-ink" : i === index ? "bg-cobalt" : "bg-grid"}`} />
            ))}
          </span>
        </div>
      )}

      <div className="sheet px-5 py-6 sm:px-7 sm:py-8">
        <p className="max-w-[62ch] text-[1.25rem] leading-[1.6] sm:text-[1.35rem]">
          {segs.map((s, i) => {
            if (!s.phrase) return <span key={i}>{s.text}</span>;
            const isClue = s.phrase === item.clue;
            if (revealed) {
              if (isClue) return <span key={i} className="marker marker-sweep font-semibold">{s.text}</span>;
              if (s.phrase === clue) return <span key={i} className="underline decoration-wrong decoration-2 underline-offset-4">{s.text}</span>;
              return <span key={i}>{s.text}</span>;
            }
            if (chosen && clue === null) {
              return (
                <button key={i} type="button" onClick={() => pickClue(s.phrase!)} className="clue-candidate inline text-left">
                  {s.text}
                </button>
              );
            }
            return <span key={i}>{s.text}</span>;
          })}
        </p>
      </div>

      {!chosen && (
        <div>
          <h3 className="mb-2.5 text-[1.05rem] font-bold">Which approach fits?</h3>
          <PatternPicker value={chosen} onChange={pickPattern} />
        </div>
      )}

      {chosen && clue === null && (
        <div className="rounded-lg bg-amber-wash px-4 py-3 text-[1rem]">
          <strong>You picked {patternById[chosen].name.toLowerCase()}.</strong> Now tap the detail in the problem that gave it away (the underlined phrases).
        </div>
      )}

      {revealed && result && (
        <div className="space-y-4">
          <PatternPicker value={chosen} onChange={() => {}} correct={item.pattern!} disabled />
          <div className={`rounded-lg px-4 py-3.5 ${right ? "bg-right-wash" : "bg-wrong-wash"}`}>
            <p className="font-bold">
              {right
                ? result.clueCorrect
                  ? "Right approach, and you found the clue."
                  : "Right approach. The highlighted detail is the real giveaway."
                : `This one is ${patternById[item.pattern!].name.toLowerCase()}.`}
            </p>
            <p className="mt-1 text-ink-2">{item.why}</p>
          </div>
          <button ref={nextRef} type="button" className="btn btn-primary" onClick={() => onDone(result)}>
            {nextLabel}
          </button>
        </div>
      )}
    </div>
  );
}
