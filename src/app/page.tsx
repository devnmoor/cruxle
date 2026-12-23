import Link from "next/link";
import { AccountButton } from "@/components/Account";
import { HeroDemo } from "@/components/HeroDemo";
import { FindingCard } from "@/components/ReportView";
import { SessionBar } from "@/components/SessionBar";
import { Wordmark } from "@/components/ui";
import { MISTAKE_LABELS, MISTAKES, problemById } from "@/lib/bank";
import type { Finding } from "@/lib/engine/report";
import { FREE_SESSIONS_PER_WEEK, paymentsOn, priceLabel, SPRINT } from "@/lib/plan";

const EXAMPLES: Record<string, string> = {
  misread: "Counted 1 + 2 = 3 as a triangle when the problem said strictly greater.",
  wrong_pattern: "Reached for a sliding window when negative numbers made it impossible.",
  wrong_details: "Moved the taller wall instead of the shorter one.",
  boundary: "Looped while lo <= hi and used the same locker twice.",
  too_slow: "Correct, but checked every triple of 800 numbers.",
  couldnt_start: "Stared at the editor; never wrote the first line.",
};

/** An invented week, labeled as an example on the page. */
const SAMPLE: Finding[] = [
  {
    id: "mistake",
    title: "Right idea, wrong details",
    evidence: "It happened 3 times this week. You picked an approach that works, then updated the state in the wrong order.",
    fix: MISTAKE_LABELS.wrong_details.advice,
  },
  {
    id: "trap",
    title: "You reach for a sliding window when it doesn't fit",
    evidence: "You picked it first twice this week on problems with negative numbers.",
    fix: "Before you commit to a tool, name the detail in the statement that makes it valid.",
  },
];

/** The page is built once per deploy, so this follows whether the server had a key at build time. */
const coachOn = Boolean(process.env.ANTHROPIC_API_KEY);

export default function Home() {
  const a = problemById["tp-pair-a"];
  const b = problemById["tp-pair-b"];
  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Wordmark size="lg" />
        <nav className="flex items-center gap-2 text-[0.95rem] sm:gap-4" aria-label="Main">
          <Link href="/daily" className="hidden font-semibold text-ink-2 hover:text-ink sm:inline">
            Daily Crux
          </Link>
          <Link href="/toolbox" className="hidden font-semibold text-ink-2 hover:text-ink sm:inline">
            Toolbox
          </Link>
          <Link href="/pricing" className="hidden font-semibold text-ink-2 hover:text-ink sm:inline">
            Pricing
          </Link>
          <AccountButton />
          <Link href="/today" className="btn btn-quiet px-3.5 py-2">
            Open the app
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-5 pb-20 pt-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:pt-14">
          <div className="max-w-xl">
            <h1 className="text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-display">
              Find out why you miss coding problems.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[1.2rem] leading-relaxed text-ink-2">
              Solving another hundred won't tell you. Cruxle finds the step where your thinking broke, then builds tomorrow's 20 minutes around fixing it.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/daily" className="btn btn-primary">
                Play today's Daily Crux
              </Link>
              <Link href="/start" className="btn btn-quiet">
                Take the free baseline
              </Link>
            </div>
            <p className="mt-3 text-sm text-ink-2">The Daily Crux takes two minutes and needs no account. Or try a problem right here.</p>
          </div>
          <div aria-label="Try one problem">
            <HeroDemo />
          </div>
        </section>

        <section className="border-t border-rule bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight">"Wrong answer" isn't a diagnosis</h2>
            <p className="mt-2 max-w-[62ch] text-lg text-ink-2">Every miss gets one of six causes, based on the approach you picked, the tests that failed and the hints you used. If Cruxle guesses wrong, you fix the label in one tap.</p>
            <dl className="mt-8 grid gap-x-10 gap-y-5 md:grid-cols-2">
              {MISTAKES.map((m) => (
                <div key={m} className="border-l-[3px] border-rule pl-4">
                  <dt className="font-bold">{MISTAKE_LABELS[m].label}</dt>
                  <dd className="text-ink-2">{EXAMPLES[m]}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="border-t border-rule">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">A weekly report on what's holding you back</h2>
              <p className="mt-2 text-lg text-ink-2">Your Mistake Report ranks the habits behind the week's misses and tells you what to do about each one.</p>
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-ink-2">Example report</p>
              <ol className="space-y-3">
                {SAMPLE.map((f, i) => (
                  <FindingCard key={f.id} f={f} n={i + 1} />
                ))}
              </ol>
            </div>
          </div>
        </section>

        <section className="border-t border-rule bg-white">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight">Twenty minutes a day</h2>
            <p className="mt-2 max-w-[60ch] text-lg text-ink-2">Short enough to keep doing, structured so each minute trains something grinding doesn't.</p>
            <div className="mt-8">
              <SessionBar showNotes />
            </div>
            <div className="mt-10 grid gap-8 md:grid-cols-2">
              <div>
                <h3 className="text-lg font-bold">The same four steps, every problem</h3>
                <p className="mt-1 text-ink-2">
                  Brute force, budget, bottleneck, tool. It's how strong candidates talk through a problem they've never seen, and it works on any topic. Every wrong option explains
                  itself, and when several approaches work, you see all of them with their running times.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-bold">Help that fades</h3>
                <p className="mt-1 text-ink-2">
                  On a new pattern you're guided through every step. As you get it, you write your own plan first and only check it. Once it's solid, you plan and code on your own,
                  the way the interview will ask you to.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-bold">Mixed and unlabeled, on purpose</h3>
                <p className="mt-1 text-ink-2">
                  Most prep is organized by topic, so the chapter title gives the answer away before you've read the problem. Cruxle mixes every topic and labels nothing, because
                  working out the approach yourself is exactly what the interview tests.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-bold">{coachOn ? "Every term one tap away, and a coach that asks" : "Every term one tap away, and hints that build"}</h3>
                <p className="mt-1 text-ink-2">
                  Forgot what a heap is or what O(n log n) means? Tap it for a plain definition, when to use it, and what it costs. {coachOn
                    ? "When you're stuck coding, the AI coach reads your code and replies with a question. It never writes the solution."
                    : "When you're stuck coding, open one hint at a time, from a small question up to pseudocode."}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-rule">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">Reviews come back as siblings</h2>
              <p className="mt-2 text-lg text-ink-2">
                A problem you missed returns on a spaced schedule, but as a sibling: same core idea, new story and numbers. Remembering the answer won't help, so you learn the idea instead of the problem.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[a, b].map((p, i) => (
                <div key={p.id} className="sheet px-4 py-4">
                  <p className="text-sm text-ink-2">{i === 0 ? "Day 3" : "Day 9, review"}</p>
                  <p className="text-lg font-bold">{p.title}</p>
                  <p className="mt-1 text-[0.95rem]">{p.statement.split("\n")[0].replace(/[`*]/g, "")}</p>
                </div>
              ))}
              <p className="text-[0.95rem] text-ink-2 sm:col-span-2">
                Shared crux: <span className="marker">sorted order tells you which pointer to move</span>.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-rule bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">See if it worked</h2>
              <p className="mt-3 text-lg text-ink-2">Take a 30-minute test on unseen problems on day 1, and a matched one after week 6. Compare the scores yourself.</p>
              <Link href="/measurement" className="btn btn-quiet mt-5">
                How the tests work
              </Link>
            </div>
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight">{paymentsOn ? `Start free. Go further for ${priceLabel()}.` : "Free while we're getting started"}</h2>
              <p className="mt-3 text-lg text-ink-2">
                {paymentsOn
                  ? `${FREE_SESSIONS_PER_WEEK} sessions a week are free. The Sprint is ${SPRINT.days / 7} weeks of unlimited practice, a coach that reads your code, and the full report. You pay once.`
                  : "Every session and the full Mistake Report are open to everyone for now."}
              </p>
              <Link href="/pricing" className="btn btn-primary mt-5">
                {paymentsOn ? "See what's included" : "See the plan"}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 pb-4 pt-8 text-sm text-ink-2">
          <Wordmark />
          <p>Original problems, written and tested in-house. Python runs in your browser.</p>
        </div>
        <div className="mx-auto max-w-6xl px-5 pb-8 text-sm text-ink-2">
          <p>
            Made by{" "}
            <a href="https://github.com/devnmoor" className="font-semibold text-ink hover:underline">
              Nora Moor
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
}
