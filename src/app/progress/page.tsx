"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { AppHeader, Meter } from "@/components/ui";
import { MISTAKE_LABELS, MISTAKES, patternById, PATTERN_IDS, STEP_KINDS, STEP_LABELS } from "@/lib/bank";
import { guaranteeStatus, repairDay, type DayStatus } from "@/lib/engine/guarantee";
import { learningInsights, skillSentences, topMistakes } from "@/lib/engine/insights";
import { scaffoldLevel } from "@/lib/engine/planner";
import { dateKey, parseDateKey } from "@/lib/engine/rng";
import { readiness } from "@/lib/engine/scoring";
import { skill, type LearnerState } from "@/lib/engine/state";
import { exportLearner, importLearner, updateLearner, useHydrated, useLearner } from "@/lib/store";
import { eraseEverywhere, useAccount } from "@/lib/sync";

const LEVEL_LABEL = ["Guided", "Lighter help", "On your own"] as const;

/** Each thinking step as a habit: the BKT estimate for brute/budget/bottleneck, and recognition across practiced patterns for the tool. */
function stepHabits(s: LearnerState) {
  return STEP_KINDS.map((k) => {
    if (k !== "tool") {
      const sk = skill(s, `step:${k}`);
      return { k, value: sk.pL, n: sk.n };
    }
    const seen = PATTERN_IDS.map((p) => skill(s, `recognize:${p}`)).filter((x) => x.n > 0);
    return { k, value: seen.length ? seen.reduce((a, x) => a + x.pL, 0) / seen.length : skill(s, "recognize:heap").pL, n: seen.reduce((a, x) => a + x.n, 0) };
  });
}

const DAY_STYLE: Record<DayStatus, string> = {
  qualified: "bg-ink",
  busy: "bg-ink-2",
  repaired: "bg-amber",
  missed: "bg-wrong",
  today: "bg-cobalt",
  future: "bg-grid",
};

export default function ProgressPage() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const fileRef = useRef<HTMLInputElement>(null);
  const account = useAccount();
  const [importMsg, setImportMsg] = useState<string | null>(null);
  if (!hydrated) return <AppHeader />;

  const today = dateKey();
  const ready = readiness(learner);
  const sentences = skillSentences(learner);
  const insights = learningInsights(learner);
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const weekMistakes = topMistakes(learner, weekAgo);
  const g = guaranteeStatus(learner, today);
  const history = [
    ...(learner.program.baseline ? [{ label: "Baseline", date: learner.program.baseline.date, score: learner.program.baseline.score }] : []),
    ...learner.checkins.map((c, i) => ({ label: `Check-in ${i + 1}`, date: c.date, score: c.score })),
    ...(learner.program.final ? [{ label: "Final", date: learner.program.final.date, score: learner.program.final.score }] : []),
  ];
  const sessionsDone = Object.values(learner.days).filter((d) => d.sessionDone).length;
  const pathsWalked = new Set(learner.pathLog.map((a) => a.problemId)).size;
  const habits = stepHabits(learner);

  function download() {
    const blob = new Blob([exportLearner()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cruxle-progress-${today}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl space-y-12 px-5 pb-20 pt-8">
        <section className="grid gap-8 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Your progress</h1>
            <p className="mt-4 text-sm text-ink-2">Readiness Score</p>
            <p className="text-6xl font-extrabold tracking-tight">{ready.score}</p>
            <p className="mt-2 max-w-[42ch] text-ink-2">
              {ready.unseen === null
                ? "Based on practice only, so it's capped at 60. Take the baseline or a check-in to measure yourself on problems you haven't seen."
                : "Half of this comes from your latest timed set of brand-new problems; the rest from your practice."}
            </p>
            <p className="mt-3 text-ink-2">
              {sessionsDone} session{sessionsDone === 1 ? "" : "s"} done, {learner.attempts.length} problem{learner.attempts.length === 1 ? "" : "s"} attempted, {pathsWalked} problem{pathsWalked === 1 ? "" : "s"} reasoned through.
            </p>
          </div>
          <div>
            <h2 className="text-lg font-bold">Unseen-problem scores</h2>
            {history.length === 0 ? (
              <p className="mt-1 text-ink-2">No timed sets yet. Your baseline will be the first point.</p>
            ) : (
              <ol className="mt-3 space-y-2">
                {history.map((h, i) => (
                  <li key={i} className="grid grid-cols-[7rem_1fr_3rem] items-center gap-3">
                    <span className="text-sm">
                      {h.label}
                      <span className="block text-ink-3">{parseDateKey(h.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                    </span>
                    <Meter value={h.score / 100} label={`${h.label} score`} />
                    <span className="text-end font-mono">{h.score}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">Thinking habits</h2>
          <p className="max-w-[64ch] text-ink-2">The four steps you practice on every problem. These carry over to problems you've never seen, which is the point.</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {habits.map((h) => (
              <li key={h.k} className="sheet-plain px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-bold">{STEP_LABELS[h.k].label}</span>
                  <span className="text-sm text-ink-2">{h.n === 0 ? "not practiced yet" : `${Math.round(h.value * 100)}%`}</span>
                </div>
                <div className="mt-2">
                  <Meter value={h.value} label={`${STEP_LABELS[h.k].label} habit`} />
                </div>
                <p className="mt-2 text-sm text-ink-2">{STEP_LABELS[h.k].habit}.</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">Skill map</h2>
          <p className="max-w-[64ch] text-ink-2">
            Reasoning your way to an approach and coding it are different skills, so Cruxle tracks them separately. As you improve, the help on each pattern fades.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-rule text-sm text-ink-2">
                  <th className="py-2 pr-4 font-semibold">Pattern</th>
                  <th className="py-2 pr-4 font-semibold">Reason to it</th>
                  <th className="py-2 pr-4 font-semibold">Code it</th>
                  <th className="py-2 pr-4 font-semibold">Help</th>
                  <th className="py-2 font-semibold">What Cruxle sees</th>
                </tr>
              </thead>
              <tbody>
                {sentences.map((s) => (
                  <tr key={s.pattern} className="border-b border-grid align-top">
                    <td className="py-3 pr-4 font-semibold">
                      <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: patternById[s.pattern].color }} />
                      {patternById[s.pattern].name}
                    </td>
                    <td className="w-32 py-4 pr-4">
                      <Meter value={s.recognize} label={`Reason to ${patternById[s.pattern].name}`} />
                    </td>
                    <td className="w-32 py-4 pr-4">
                      <Meter value={s.implement} color="var(--color-ink)" label={`Code ${patternById[s.pattern].name}`} />
                    </td>
                    <td className="whitespace-nowrap py-3 pr-4 text-sm text-ink-2">{LEVEL_LABEL[scaffoldLevel(learner, s.pattern)]}</td>
                    <td className="py-3 text-[0.95rem]">{s.sentence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-8 md:grid-cols-2">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">This week's top mistakes</h2>
            {weekMistakes.length === 0 ? (
              <p className="mt-2 text-ink-2">No mistakes logged in the last 7 days.</p>
            ) : (
              <ol className="mt-3 space-y-3">
                {weekMistakes.map((m, i) => (
                  <li key={m.mistake} className="sheet-plain px-4 py-3">
                    <p className="font-bold">
                      {i + 1}. {MISTAKE_LABELS[m.mistake].label} <span className="font-normal text-ink-2">({m.count})</span>
                    </p>
                    <p className="text-[0.95rem] text-ink-2">{MISTAKE_LABELS[m.mistake].advice}</p>
                  </li>
                ))}
              </ol>
            )}
            <p className="mt-3 text-[0.95rem]">
              Every question you've missed, with what you struggle with most, is in{" "}
              <Link href="/mistakes" className="font-semibold text-cobalt underline-offset-4 hover:underline">
                your mistakes
              </Link>
              , each with a step-by-step explanation and video.
            </p>
            <h3 className="mt-6 font-bold">Habits, all time</h3>
            <ul className="mt-2 space-y-2">
              {MISTAKES.map((m) => (
                <li key={m} className="grid grid-cols-[9rem_1fr] items-center gap-3 text-sm">
                  <span>Avoids {MISTAKE_LABELS[m].short.toLowerCase()}</span>
                  <Meter value={skill(learner, `avoid:${m}`).pL} color="var(--color-right)" label={`Avoids ${MISTAKE_LABELS[m].short}`} />
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">How you learn</h2>
            {insights.length === 0 ? (
              <p className="mt-2 text-ink-2">After a week or two of sessions, patterns in how you practice show up here, like rushing when the timer is on, or a topic that fades after a week away.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {insights.map((x) => (
                  <li key={x.id} className={`rounded-lg px-4 py-3 ${x.tone === "warn" ? "bg-amber-wash" : x.tone === "good" ? "bg-right-wash" : "bg-cobalt-wash"}`}>
                    <p className="font-bold">{x.title}</p>
                    <p className="text-[0.95rem] text-ink-2">{x.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-extrabold tracking-tight">Six-week program</h2>
          {!g.enrolled ? (
            <p className="mt-2 text-ink-2">
              The 6 weeks start the day you take the <Link href="/start" className="font-semibold text-cobalt underline-offset-4 hover:underline">baseline</Link>.
            </p>
          ) : (
            <>
              <p className="mt-1 text-ink-2">
                Day {g.day} of 42. {g.qualifiedDays} qualifying days, {g.repairsLeft} streak repairs left. <Link href="/measurement" className="font-semibold text-cobalt underline-offset-4 hover:underline">How improvement is measured</Link>
              </p>
              <div className="mt-4 grid max-w-xl grid-cols-7 gap-1.5" role="grid" aria-label="42-day program">
                {g.dayStatuses.map((d) => (
                  <button
                    key={d.date}
                    type="button"
                    disabled={d.status !== "missed" || g.repairsLeft === 0}
                    onClick={() => updateLearner((s) => repairDay(s, d.date, today))}
                    title={`${d.date}: ${d.status}${d.minutes ? `, ${d.minutes} min` : ""}${d.status === "missed" && g.repairsLeft ? " (click to repair)" : ""}`}
                    className={`aspect-square rounded-sm ${DAY_STYLE[d.status]} disabled:cursor-default`}
                  />
                ))}
              </div>
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
                <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-ink align-middle" />20+ min</span>
                <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-ink-2 align-middle" />busy day</span>
                <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-amber align-middle" />repaired</span>
                <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-wrong align-middle" />missed (click to repair)</span>
              </p>
            </>
          )}
        </section>

        <section className="border-t border-rule pt-8">
          <h2 className="text-lg font-bold">Your data</h2>
          <p className="max-w-[60ch] text-ink-2">
            {account.email ? (
              <>Saved in this browser and to your account ({account.email}), so it follows you to any device you sign in on.</>
            ) : account.status === "off" ? (
              "Progress is stored in this browser. Export it to move to another device."
            ) : (
              <>
                Saved in this browser only. <Link href="/login?next=/progress" className="font-semibold text-cobalt underline-offset-4 hover:underline">Sign in</Link> to keep it on every
                device, or export it.
              </>
            )}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button className="btn btn-quiet" onClick={download}>
              Export progress
            </button>
            <button className="btn btn-quiet" onClick={() => fileRef.current?.click()}>
              Import progress
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = importLearner(await f.text());
                setImportMsg(r.ok ? "Progress imported." : r.error);
              }}
            />
            <button
              className="btn btn-quiet text-wrong"
              onClick={() => {
                const where = account.email ? "in this browser and in your account" : "in this browser";
                if (window.confirm(`Erase all progress ${where}? This can't be undone.`)) void eraseEverywhere();
              }}
            >
              Erase progress
            </button>
          </div>
          {importMsg && <p className="mt-2 text-sm">{importMsg}</p>}
        </section>
      </main>
    </>
  );
}
