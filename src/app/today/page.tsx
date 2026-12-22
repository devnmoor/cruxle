"use client";
import Link from "next/link";
import { AppHeader } from "@/components/ui";
import { SessionBar } from "@/components/SessionBar";
import { FreeSessionsNote } from "@/components/Sprint";
import { MISTAKE_LABELS } from "@/lib/bank";
import { currentStreak, guaranteeStatus, GUARANTEE } from "@/lib/engine/guarantee";
import { topMistakes } from "@/lib/engine/insights";
import { mistakeLog } from "@/lib/engine/mistakes";
import { daysBetween, dateKey } from "@/lib/engine/rng";
import { readiness } from "@/lib/engine/scoring";
import { daysLeft } from "@/lib/access";
import { updateLearner, useHydrated, useLearner } from "@/lib/store";
import { useAccess } from "@/lib/useAccess";

/** One worked example of the four steps, shown until dismissed. */
const WALK = [
  { step: "Brute force", say: "Add up every run of days and count the ones that hit k.", why: "O(n²): correct, and the baseline you'll improve." },
  { step: "Budget", say: "Up to 100,000 entries, so about O(n log n) or faster.", why: "The input limit tells you how fast you need to be." },
  { step: "Bottleneck", say: "A run sums to k exactly when two running totals differ by k.", why: "The observation that removes the wasted work." },
  { step: "Tool", say: "Prefix sums, with a hash map counting each running total.", why: "O(n). A sliding window looks right but breaks on negatives." },
];

function Walkthrough() {
  return (
    <section className="sheet-plain px-6 py-6" aria-labelledby="how-it-works">
      <h2 id="how-it-works" className="text-xl font-extrabold tracking-tight">
        How every Cruxle problem works
      </h2>
      <p className="mt-1 max-w-[64ch] text-ink-2">
        You don't memorize solutions here. You practice the four steps that get you to one, on any topic. Here they are on a problem: count the runs of consecutive days in a
        ledger that add up to exactly k.
      </p>
      <ol className="mt-4 grid gap-3 md:grid-cols-4">
        {WALK.map((w, i) => (
          <li key={w.step} className="border-l-[3px] border-cobalt pl-3">
            <p className="text-sm font-bold text-cobalt">
              {i + 1}. {w.step}
            </p>
            <p className="mt-0.5 font-semibold leading-snug">{w.say}</p>
            <p className="mt-1 text-sm text-ink-2">{w.why}</p>
          </li>
        ))}
      </ol>
      <ul className="mt-4 list-disc space-y-1 pl-5 text-[0.95rem] text-ink-2">
        <li>Wrong picks explain why they're wrong; try again. When several approaches work, you'll see all of them with their running times.</li>
        <li>Tap any underlined term for a plain definition. The Toolbox has all of them.</li>
        <li>The help fades: once a pattern is solid, you write your own plan first, then plan and code on your own.</li>
      </ul>
      <button
        type="button"
        className="btn btn-quiet mt-4"
        onClick={() => updateLearner((s) => ({ ...s, profile: { ...s.profile, walkthroughDone: true } }))}
      >
        Got it
      </button>
    </section>
  );
}

export default function TodayPage() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const access = useAccess();
  if (!hydrated) return <AppHeader />;

  const today = dateKey();
  const day = learner.days[today];
  const minutes = Math.floor((day?.activeMs ?? 0) / 60000);
  const streak = currentStreak(learner, today);
  const ready = readiness(learner);
  const g = guaranteeStatus(learner, today);
  const lastUnseen = [learner.program.baseline?.date, ...learner.checkins.map((c) => c.date)].filter(Boolean).sort().pop();
  const checkinDue = !!learner.program.baseline && !!lastUnseen && daysBetween(lastUnseen, today) >= 7 && !learner.program.final;
  const mistakes = topMistakes(learner, new Date(Date.now() - 7 * 86400000).toISOString());
  const log = mistakeLog(learner);
  const open = log.filter((e) => e.status === "open").length;
  const saved = learner.notebook.filter((e) => !e.deletedAt).length;

  return (
    <>
      <AppHeader right={<span>{streak > 0 ? `${streak}-day streak` : "No streak yet"}</span>} />
      <main className="mx-auto max-w-5xl space-y-8 px-5 pb-16 pt-8">
        {!learner.profile.walkthroughDone && <Walkthrough />}
        {!learner.program.baseline && (
          <section className="rounded-lg bg-cobalt-wash px-5 py-5">
            <h2 className="text-xl font-bold">Start with your baseline</h2>
            <p className="max-w-[60ch] text-ink-2">
              A 30-minute timed set of brand-new problems. It's your starting score, it tunes your first sessions, and it's what you'll compare your final test against.
            </p>
            <div className="mt-3 flex flex-wrap gap-3">
              <Link href="/start" className="btn btn-primary">
                Take the baseline
              </Link>
              <Link href="/session" className="btn btn-quiet">
                Practice without it
              </Link>
            </div>
          </section>
        )}

        {checkinDue && (
          <section className="rounded-lg bg-amber-wash px-5 py-4">
            <h2 className="text-lg font-bold">Your weekly check-in is due</h2>
            <p className="text-ink-2">15 minutes on problems you've never seen. It updates your Readiness Score, so you know whether you're improving or just busy.</p>
            <Link href="/checkin" className="btn btn-primary mt-3">
              Take the check-in
            </Link>
          </section>
        )}

        {g.finalUnlocked && !learner.program.final && (
          <section className="rounded-lg bg-right-wash px-5 py-4">
            <h2 className="text-lg font-bold">Week 6 is done. Your final test is unlocked.</h2>
            <Link href="/final" className="btn btn-primary mt-3">
              Take the final test
            </Link>
          </section>
        )}

        <section className="sheet-plain px-6 py-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="text-3xl font-extrabold tracking-tight">{day?.sessionDone ? "Today's session is done" : "Today's 20 minutes"}</h1>
            <span className="text-ink-2">{minutes} active min today</span>
          </div>
          <div className="my-5">
            <SessionBar showNotes done={day?.sessionDone ? ["warmup", "think", "problem", "debrief"] : []} />
          </div>
          {day?.sessionDone ? (
            <p className="text-ink-2">
              Come back tomorrow for a new set. Want more today? Play the <Link className="font-semibold text-cobalt underline-offset-4 hover:underline" href="/daily">Daily Crux</Link>.
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Link href="/session" className="btn btn-primary">
                Start today's session
              </Link>
              <Link href="/session?mode=busy" className="btn btn-quiet">
                Busy day: 10 minutes, no coding
              </Link>
            </div>
          )}
          <FreeSessionsNote />
          {access.active && access.until && <p className="mt-4 text-sm text-ink-2">Sprint: {daysLeft(access.until)} days left.</p>}
        </section>

        {log.length > 0 && (
          <section className="flex flex-wrap items-center gap-4 rounded-lg border border-rule bg-white px-5 py-4">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold">{open > 0 ? `${open} mistake${open === 1 ? "" : "s"} to review` : "No open mistakes"}</h2>
              <p className="text-ink-2">
                {open > 0 ? "Each has a step-by-step explanation and a short video." : "Everything you've missed, you've since gotten right."}
                {saved > 0 ? ` ${saved} saved in your notebook.` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              <Link href="/report" className="btn btn-primary px-4 py-2">
                This week's report
              </Link>
              <Link href="/mistakes" className="btn btn-quiet px-4 py-2">
                All mistakes
              </Link>
              {saved > 0 && (
                <Link href="/notebook" className="btn btn-quiet px-4 py-2">
                  Notebook
                </Link>
              )}
            </div>
          </section>
        )}

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="sheet-plain px-5 py-4">
            <p className="text-sm text-ink-2">Readiness Score</p>
            <p className="text-3xl font-extrabold">{ready.score}</p>
            <p className="text-sm text-ink-2">{ready.unseen === null ? "Capped at 60 until you've done a timed set" : "Updated by your weekly check-in"}</p>
          </div>
          <div className="sheet-plain px-5 py-4">
            <p className="text-sm text-ink-2">Six-week program</p>
            {g.enrolled ? (
              <>
                <p className="text-3xl font-extrabold">
                  Day {g.day} of {GUARANTEE.programDays}
                </p>
                <p className="text-sm text-ink-2">
                  {g.qualifiedDays} day{g.qualifiedDays === 1 ? "" : "s"} practiced. Your final opens on day {GUARANTEE.programDays}.
                </p>
              </>
            ) : (
              <p className="mt-1 text-ink-2">Starts when you take the baseline.</p>
            )}
          </div>
          <div className="sheet-plain px-5 py-4">
            <p className="text-sm text-ink-2">This week's top mistake</p>
            {mistakes[0] ? (
              <>
                <p className="text-xl font-extrabold">{MISTAKE_LABELS[mistakes[0].mistake].label}</p>
                <p className="text-sm text-ink-2">{mistakes[0].count} time{mistakes[0].count > 1 ? "s" : ""}. It's in your warm-ups.</p>
              </>
            ) : (
              <p className="mt-1 text-ink-2">Nothing logged yet.</p>
            )}
          </div>
        </section>
      </main>
    </>
  );
}
