"use client";
import { CodeText } from "@/components/ui";
import Link from "next/link";
import { useMemo, useState } from "react";
import { SignUpNudge } from "@/components/Account";
import { MISTAKE_LABELS, patternById, problemById, type PatternId } from "@/lib/bank";
import { explain } from "@/lib/engine/explain";
import { GROUP_LABELS, mistakeLog, mistakeStats, type MistakeEntry, type MistakeStats, type QuestionKind, type RateRow } from "@/lib/engine/mistakes";
import { parseDateKey } from "@/lib/engine/rng";
import { inNotebook, saveToNotebook, setCleared } from "@/lib/engine/state";
import { updateLearner, useHydrated, useLearner } from "@/lib/store";

const pct = (x: number) => `${Math.round(x * 100)}%`;
const RIGHT = "var(--color-right)";
const WRONG = "var(--color-wrong)";

function when(iso: string): string {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Horizontal bars of miss rate: one hue, value at the tip, details on hover and in the row. */
function RateBars<K extends string>({ rows, name, caption }: { rows: RateRow<K>[]; name: (k: K) => string; caption: string }) {
  if (!rows.length) return <p className="text-ink-2">Nothing answered yet.</p>;
  return (
    <figure>
      <figcaption className="sr-only">{caption}</figcaption>
      <ul className="space-y-2.5">
        {rows.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(7rem,9.5rem)_minmax(0,1fr)] items-center gap-x-3" title={`${name(r.id)}: ${r.missed} of ${r.answered} answers missed${r.open ? `, ${r.open} still open` : ""}`}>
            <span className="min-w-0">
              <span className="block truncate font-semibold">{name(r.id)}</span>
              <span className="block text-xs text-ink-2">
                {r.missed} of {r.answered} missed{r.open ? ` · ${r.open} open` : ""}
              </span>
            </span>
            <span className="flex items-center gap-2">
              <span className="relative h-2.5 flex-1 rounded-r-[4px] bg-grid/60">
                <span className="absolute inset-y-0 left-0 rounded-r-[4px]" style={{ width: `${Math.max(r.missed ? 2 : 0, r.rate * 100)}%`, background: WRONG }} />
              </span>
              <span className="w-10 text-end font-mono text-sm text-ink">{r.answered ? pct(r.rate) : "–"}</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** Missed vs fixed per week, as paired columns; the table view carries every number. */
function WeekTrend({ weeks }: { weeks: MistakeStats["weeks"] }) {
  const max = Math.max(1, ...weeks.flatMap((w) => [w.missed, w.fixed]));
  const last = weeks[weeks.length - 1];
  const label = (d: string) => parseDateKey(d).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <figure className="space-y-2">
      <div className="flex flex-wrap items-center gap-4 text-sm text-ink-2" aria-hidden>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: WRONG }} /> Missed
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: RIGHT }} /> Fixed (right after a miss)
        </span>
      </div>
      <div className="flex h-28 items-end gap-2 border-b border-rule" role="img" aria-label={`Last 8 weeks. This week: ${last.missed} missed, ${last.fixed} fixed.`}>
        {weeks.map((w, i) => (
          <div key={w.start} className="flex h-full flex-1 flex-col justify-end" title={`Week of ${label(w.start)}: ${w.missed} missed, ${w.fixed} fixed`}>
            <div className="flex items-end justify-center gap-[2px]">
              {(["missed", "fixed"] as const).map((k) => (
                <span key={k} className="flex w-full max-w-[12px] flex-col items-center justify-end">
                  {/* The latest week is labeled; the rest are on hover and in the table. */}
                  {i === weeks.length - 1 && w[k] > 0 && <span className="mb-0.5 font-mono text-[0.7rem] text-ink-2">{w[k]}</span>}
                  <span className="w-full rounded-t-[4px]" style={{ height: `${(w[k] / max) * 80}px`, background: k === "missed" ? WRONG : RIGHT }} />
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-2 text-[0.7rem] text-ink-3" aria-hidden>
        {weeks.map((w, i) => (
          <span key={w.start} className="flex-1 text-center">
            {i % 2 === 1 || i === weeks.length - 1 ? (i === weeks.length - 1 ? "this wk" : label(w.start)) : ""}
          </span>
        ))}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold text-cobalt">See as a table</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr className="text-ink-2">
              <th className="font-semibold">Week of</th>
              <th className="font-semibold">Missed</th>
              <th className="font-semibold">Fixed</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.start} className="border-t border-rule">
                <td>{label(w.start)}</td>
                <td className="font-mono">{w.missed}</td>
                <td className="font-mono">{w.fixed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Stats({ s }: { s: MistakeStats }) {
  const tiles = [
    { label: "Open", value: s.open, sub: "questions to review" },
    { label: "Fixed", value: s.fixed + s.cleared, sub: "got right or marked understood" },
    { label: "Missed this week", value: s.missesThisWeek, sub: `of ${s.answered} answers ever` },
    { label: "Fixed this week", value: s.fixedThisWeek, sub: "right after a miss" },
  ];
  const steps = s.byGroup.filter((g) => g.answered > 0);
  return (
    <section aria-labelledby="stats-head" className="space-y-6">
      <h2 id="stats-head" className="sr-only">
        Where you struggle
      </h2>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="sheet-plain px-4 py-3">
            <dt className="text-sm text-ink-2">{t.label}</dt>
            <dd className="text-3xl font-extrabold">{t.value}</dd>
            <dd className="text-xs text-ink-2">{t.sub}</dd>
          </div>
        ))}
      </dl>
      {s.headline.length > 0 && (
        <div className="rounded-lg bg-amber-wash px-5 py-4">
          <p className="mb-1 font-bold">What the numbers say</p>
          <ul className="list-disc space-y-1 pl-5">
            {s.headline.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="sheet-plain px-5 py-4">
          <h3 className="font-bold">Topics, by how often you miss them</h3>
          <p className="mb-3 text-sm text-ink-2">Share of your answers on each topic that were wrong.</p>
          <RateBars rows={s.byPattern} name={(k: PatternId) => patternById[k].name} caption="Miss rate by topic" />
        </div>
        <div className="space-y-6">
          <div className="sheet-plain px-5 py-4">
            <h3 className="font-bold">Where in your thinking it breaks</h3>
            <p className="mb-3 text-sm text-ink-2">Miss rate for each thinking step, coding and warm-ups.</p>
            <RateBars rows={steps} name={(k) => GROUP_LABELS[k]} caption="Miss rate by thinking step" />
          </div>
        </div>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="sheet-plain px-5 py-4">
          <h3 className="mb-3 font-bold">The last 8 weeks</h3>
          <WeekTrend weeks={s.weeks} />
        </div>
        <div className="sheet-plain space-y-4 px-5 py-4">
          <div>
            <h3 className="font-bold">Kinds of mistakes</h3>
            {s.byMistake.length ? (
              <ul className="mt-2 flex flex-wrap gap-2">
                {s.byMistake.map((m) => (
                  <li key={m.id} className="rounded-full border border-rule bg-white px-3 py-1 text-sm" title={MISTAKE_LABELS[m.id].advice}>
                    <span className="font-semibold">{MISTAKE_LABELS[m.id].short}</span> <span className="font-mono text-ink-2">{m.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-2">Diagnosed from coding problems and warm-ups. None yet.</p>
            )}
          </div>
          <div>
            <h3 className="font-bold">Tools you reach for when they don't fit</h3>
            {s.traps.length ? (
              <>
                <ul className="mt-2 space-y-1">
                  {s.traps.map((t) => (
                    <li key={t.term} className="flex justify-between gap-3">
                      <span>{t.term}</span>
                      <span className="font-mono text-sm text-ink-2">{t.count}×</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm text-ink-2">
                  Of your wrong tool picks, {s.toolVerdicts.slow} {s.toolVerdicts.slow === 1 ? "was" : "were"} correct but too slow and {s.toolVerdicts.no} couldn't work at all.
                </p>
              </>
            ) : (
              <p className="text-sm text-ink-2">From the tool step of thinking paths. None yet.</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function EntryCard({ e, saved }: { e: MistakeEntry; saved: boolean }) {
  const p = problemById[e.problemId];
  const ex = useMemo(() => explain(e.key, { pick: e.lastWrongPick }), [e.key, e.lastWrongPick]);
  const yours = ex?.picked !== undefined && ex.choices ? ex.choices[ex.picked].text : null;
  const href = `/explain?q=${encodeURIComponent(e.key)}`;
  return (
    <li className="sheet-plain px-5 py-4" id={e.key}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: patternById[e.pattern].color }}>
          {patternById[e.pattern].name}
        </span>
        <span className="font-semibold text-ink-2">{e.label}</span>
        <span className="text-ink-3">·</span>
        <span className="text-ink-2">{p.title}</span>
        <span
          className={`ml-auto rounded-full px-2 py-0.5 text-xs font-bold ${
            e.status === "open" ? "bg-wrong-wash text-wrong" : e.status === "fixed" ? "bg-right-wash text-right" : "bg-paper text-ink-2"
          }`}
        >
          {e.status === "open" ? "Open" : e.status === "fixed" ? "Fixed" : "Understood"}
        </span>
      </div>
      <p className="mt-2 font-semibold leading-snug"><CodeText text={e.prompt} /></p>
      {yours && (
        <p className="mt-1 text-[0.95rem]">
          <span className="text-wrong">✗</span> <span className="text-ink-2">You answered:</span> {yours}
        </p>
      )}
      {e.kind === "code" && (
        <p className="mt-1 text-[0.95rem] text-ink-2">
          {e.mistake ? `${MISTAKE_LABELS[e.mistake].label}. ` : ""}
          {e.testsTotal ? `Passed ${e.testsPassed ?? 0} of ${e.testsTotal} tests.` : ""}
        </p>
      )}
      <p className="mt-1 text-sm text-ink-3">
        Missed {e.misses === 1 ? "once" : `${e.misses} times`}, last {when(e.lastMissedAt)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={href} className="btn btn-primary px-3.5 py-2 text-[0.95rem]">
          Step by step
        </Link>
        <Link href={`${href}&view=video`} className="btn btn-quiet px-3.5 py-2 text-[0.95rem]">
          Watch the video
        </Link>
        <button
          type="button"
          className="btn btn-quiet px-3.5 py-2 text-[0.95rem]"
          disabled={saved}
          onClick={() => updateLearner((s) => saveToNotebook(s, e.key, new Date(), e.lastWrongPick))}
        >
          {saved ? "In your notebook" : "Save to notebook"}
        </button>
        {e.status === "open" && (
          <button type="button" className="px-2 text-[0.95rem] font-semibold text-ink-2 hover:text-ink" onClick={() => updateLearner((s) => setCleared(s, e.key, true, new Date()))}>
            I've got it now
          </button>
        )}
      </div>
    </li>
  );
}

type Status = "open" | "fixed" | "all";
type Kind = "all" | "step" | "code" | "warmup";

export function MistakesClient() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const log = useMemo(() => mistakeLog(learner), [learner]);
  const stats = useMemo(() => mistakeStats(learner), [learner]);
  const [status, setStatus] = useState<Status>("open");
  const [topic, setTopic] = useState<PatternId | "all">("all");
  const [kind, setKind] = useState<Kind>("all");
  const [query, setQuery] = useState("");

  if (!hydrated) return null;

  const kindOf = (k: QuestionKind): Kind => (k === "step" ? "step" : k === "code" ? "code" : "warmup");
  const q = query.trim().toLowerCase();
  const shown = log.filter(
    (e) =>
      (status === "all" || (status === "open" ? e.status === "open" : e.status !== "open")) &&
      (topic === "all" || e.pattern === topic) &&
      (kind === "all" || kindOf(e.kind) === kind) &&
      (!q || `${e.prompt} ${problemById[e.problemId].title} ${e.label}`.toLowerCase().includes(q)),
  );
  const topics = [...new Set(log.map((e) => e.pattern))];
  const counts = { open: log.filter((e) => e.status === "open").length, fixed: log.filter((e) => e.status !== "open").length, all: log.length };

  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Your mistakes</h1>
        <p className="mt-2 max-w-[66ch] text-ink-2">
          Every question you've gotten wrong, in one place, with a step-by-step explanation and a short video for each. Get one right later and it moves to Fixed on its own.
        </p>
        <Link href="/report" className="mt-2 inline-block font-semibold text-cobalt underline-offset-4 hover:underline">
          What this week's misses have in common
        </Link>
      </div>

      {log.length === 0 ? (
        <section className="sheet-plain space-y-3 px-6 py-6">
          <h2 className="text-xl font-bold">Nothing here yet</h2>
          <p className="max-w-[62ch] text-ink-2">
            When you miss a step of a thinking path, a warm-up, or a coding problem, it lands here. Then you can see where it broke, walk through the solution one step at a time, and save the explanation to your notebook.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/daily" className="btn btn-primary">
              Play the Daily Crux
            </Link>
            <Link href="/today" className="btn btn-quiet">
              Today's session
            </Link>
          </div>
        </section>
      ) : (
        <>
          <Stats s={stats} />
          <SignUpNudge what="your mistake log and notebook" />
          <section aria-labelledby="log-head" className="space-y-4">
            <h2 id="log-head" className="text-2xl font-extrabold tracking-tight">
              The log
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div role="tablist" aria-label="Status" className="flex rounded-lg border border-rule bg-white p-0.5">
                {(["open", "fixed", "all"] as Status[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="tab"
                    aria-selected={status === s}
                    onClick={() => setStatus(s)}
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold ${status === s ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
                  >
                    {s === "open" ? "Open" : s === "fixed" ? "Fixed" : "All"} <span className="font-mono">{counts[s]}</span>
                  </button>
                ))}
              </div>
              <select value={topic} onChange={(e) => setTopic(e.target.value as PatternId | "all")} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm font-semibold" aria-label="Topic">
                <option value="all">All topics</option>
                {topics.map((t) => (
                  <option key={t} value={t}>
                    {patternById[t].name}
                  </option>
                ))}
              </select>
              <select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm font-semibold" aria-label="Kind of question">
                <option value="all">All questions</option>
                <option value="step">Thinking steps</option>
                <option value="code">Coding</option>
                <option value="warmup">Warm-ups</option>
              </select>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                className="min-w-0 flex-1 rounded-lg border border-rule bg-white px-3 py-2 text-sm sm:max-w-[14rem]"
                aria-label="Search mistakes"
              />
            </div>
            {shown.length === 0 ? (
              <p className="text-ink-2">{status === "open" && counts.open === 0 ? "No open mistakes. Everything you've missed, you've since gotten right or marked as understood." : "Nothing matches these filters."}</p>
            ) : (
              <ul className="space-y-3">
                {shown.map((e) => (
                  <EntryCard key={e.key} e={e} saved={inNotebook(learner, e.key)} />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
