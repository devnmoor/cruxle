"use client";
/**
 * A stopwatch or timer around one practice question. Pausing hides the question, so
 * nobody can keep thinking with the clock stopped; the page underneath stays mounted,
 * so code and answers are still there on resume. Tests (baseline, check-in, final)
 * have their own fixed clock and never use this.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  CLOCK_CHOICES,
  CLOCK_DEFAULTS,
  clockFace,
  clockRecord,
  pauseClock,
  restartClock,
  resumeClock,
  spent,
  startClock,
  type ClockMode,
  type ClockPrefs,
  type ClockRecord,
  type ClockState,
} from "@/lib/engine/clock";
import { updateLearner, useLearner } from "@/lib/store";

const NowCtx = createContext<(() => number) | null>(null);
const wall = () => performance.now();
/** Milliseconds that stand still while the question is paused. */
export function useQuestionNow(): () => number {
  return useContext(NowCtx) ?? wall;
}

const MODES: { id: ClockMode; label: string }[] = [
  { id: "stopwatch", label: "Stopwatch" },
  { id: "timer", label: "Timer" },
  { id: "hidden", label: "Hide" },
];

/** Give it a `key` per question, so each one starts its own clock. */
export function QuestionClock({
  kind,
  onPause,
  onRecord,
  children,
}: {
  kind: "think" | "problem";
  onPause?: (paused: boolean) => void;
  /** Receives a function that reads the honest time for this question. */
  onRecord: (read: () => ClockRecord) => void;
  children: React.ReactNode;
}) {
  const learner = useLearner();
  const prefs: ClockPrefs = { ...CLOCK_DEFAULTS, ...learner.settings.clock };
  const [clock, setClock] = useState<ClockState>(() => startClock(Date.now()));
  const ref = useRef(clock);
  const [now, setNow] = useState(() => Date.now());
  const paused = clock.since === null;
  const resumeButton = useRef<HTMLButtonElement>(null);
  const minutes = kind === "think" ? prefs.thinkMin : prefs.problemMin;

  const apply = useCallback((next: ClockState) => {
    ref.current = next;
    setClock(next);
    setNow(Date.now());
  }, []);

  useEffect(() => {
    onRecord(() => clockRecord(ref.current, Date.now()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    onPause?.(paused);
    if (paused) resumeButton.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);
  useEffect(() => () => onPause?.(false), []); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (patch: Partial<ClockPrefs>) =>
    updateLearner((s) => {
      const next = { ...CLOCK_DEFAULTS, ...s.settings.clock, ...patch };
      return { ...s, settings: { ...s.settings, clock: next, timer: next.mode !== "hidden" } };
    });

  const face = clockFace(clock, now, prefs.mode === "timer" ? minutes : null);
  const questionNow = useMemo(() => () => spent(ref.current, Date.now()), []);
  const choices = [...new Set([...CLOCK_CHOICES[kind], minutes])].sort((a, b) => a - b);
  const small = "rounded-md px-2 py-1 text-sm font-semibold text-cobalt hover:bg-cobalt-wash";

  return (
    <NowCtx.Provider value={questionNow}>
      <div className={`mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 ${kind === "think" ? "mx-auto max-w-3xl" : ""}`} role="group" aria-label="Question clock">
        {prefs.mode !== "hidden" && (
          <span className={`min-w-[4.5ch] font-mono text-lg font-bold tabular-nums ${face.over ? "text-amber" : ""}`} aria-label={prefs.mode === "timer" ? (face.over ? "Time over" : "Time left") : "Time on this question"}>
            {face.text}
          </span>
        )}
        <button type="button" className={small} onClick={() => apply(paused ? resumeClock(ref.current, Date.now()) : pauseClock(ref.current, Date.now()))}>
          {paused ? "Resume" : "Pause"}
        </button>
        {prefs.mode !== "hidden" && (
          <button type="button" className={small} onClick={() => apply(restartClock(ref.current, Date.now()))}>
            Restart
          </button>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm text-ink-2">
          Clock
          <select aria-label="Clock type" className="rounded-md border border-rule bg-white px-2 py-1 text-ink" value={prefs.mode} onChange={(e) => save({ mode: e.target.value as ClockMode })}>
            {MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        {prefs.mode === "timer" && (
          <select
            aria-label="Timer length"
            className="rounded-md border border-rule bg-white px-2 py-1 text-sm"
            value={minutes}
            onChange={(e) => save(kind === "think" ? { thinkMin: Number(e.target.value) } : { problemMin: Number(e.target.value) })}
          >
            {choices.map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </select>
        )}
      </div>
      {paused && (
        <section className="mx-auto max-w-2xl space-y-3 rounded-lg border border-rule bg-white px-6 py-8" aria-label="Paused">
          <h2 className="text-2xl font-extrabold tracking-tight">Paused</h2>
          <p className="text-ink-2">The question is hidden while the clock is stopped, so your time stays honest. Your work is still here.</p>
          <button ref={resumeButton} type="button" className="btn btn-primary" onClick={() => apply(resumeClock(ref.current, Date.now()))}>
            Resume
          </button>
        </section>
      )}
      <div hidden={paused}>{children}</div>
    </NowCtx.Provider>
  );
}
