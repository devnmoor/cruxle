/**
 * The 20-minute session drawn to scale: 3 + 5 + 10 + 2 minutes.
 * Used on the landing page (static) and as the live progress bar in a session.
 */
export const STAGES = [
  { id: "warmup", label: "Warm-up", minutes: 3, note: "Fix yesterday's mistakes" },
  { id: "think", label: "Think it through", minutes: 5, note: "Reason out 2 problems, no code" },
  { id: "problem", label: "One real problem", minutes: 10, note: "Plan it, then code it" },
  { id: "debrief", label: "Debrief", minutes: 2, note: "Name the insight" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

export function SessionBar({
  active,
  done = [],
  stages = STAGES.map((s) => s.id),
  showNotes = false,
}: {
  active?: StageId;
  done?: StageId[];
  stages?: StageId[];
  showNotes?: boolean;
}) {
  const shown = STAGES.filter((s) => stages.includes(s.id));
  const total = shown.reduce((a, s) => a + s.minutes, 0);
  return (
    <ol className="flex w-full gap-1" aria-label="Session stages">
      {shown.map((s) => {
        const isDone = done.includes(s.id);
        const isActive = active === s.id;
        return (
          <li key={s.id} style={{ flexGrow: s.minutes, flexBasis: 0 }} className="min-w-0" aria-current={isActive ? "step" : undefined}>
            <div
              className={`h-2.5 rounded-sm ${isDone ? "bg-ink" : isActive ? "bg-cobalt" : "bg-grid"}`}
              title={`${s.label}: ${s.minutes} min`}
            />
            <div className={`mt-1.5 truncate text-[0.8rem] leading-tight ${isActive ? "font-bold text-ink" : "text-ink-2"}`}>
              {s.label} <span className="text-ink-3">{s.minutes}m</span>
            </div>
            {showNotes && <div className="mt-0.5 hidden text-[0.8rem] leading-snug text-ink-3 sm:block">{s.note}</div>}
          </li>
        );
      })}
      <li className="sr-only">{total} minutes total</li>
    </ol>
  );
}
