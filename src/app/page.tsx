import Link from "next/link";
import { AccountButton } from "@/components/Account";
import { HeroDemo } from "@/components/HeroDemo";
import { SessionBar } from "@/components/SessionBar";
import { Wordmark } from "@/components/ui";
import { MISTAKE_LABELS, MISTAKES, problemById } from "@/lib/bank";

const EXAMPLES: Record<string, string> = {
  misread: "Counted 1 + 2 = 3 as a triangle when the problem said strictly greater.",
  wrong_pattern: "Reached for a sliding window when negative numbers made it impossible.",
  wrong_details: "Moved the taller wall instead of the shorter one.",
  boundary: "Looped while lo <= hi and used the same locker twice.",
  too_slow: "Correct, but checked every triple of 800 numbers.",
  couldnt_start: "Stared at the editor; never wrote the first line.",
};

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
          <Link href="/guarantee" className="hidden font-semibold text-ink-2 hover:text-ink sm:inline">
            Guarantee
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
              Learn to solve the problems you haven't seen.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[1.2rem] leading-relaxed text-ink-2">
              Grinding hundreds of problems trains you to recognize the ones you've seen. Interviews test the ones you haven't. Cruxle trains the reasoning that carries over: start
              from brute force, read the limits, find the wasted work, and pick the tool that removes it.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/daily" className="btn btn-primary">
                Play today's Daily Crux
              </Link>
              <Link href="/start" className="btn btn-quiet">
                Start the 6-week program
              </Link>
            </div>
            <p className="mt-3 text-sm text-ink-2">Two minutes, free, no account. Or try one right here. Tap any underlined term for a definition.</p>
          </div>
          <div aria-label="Try one problem">
            <HeroDemo />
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
                <h3 className="text-lg font-bold">Every term one tap away, and a coach that asks</h3>
                <p className="mt-1 text-ink-2">
                  Forgot what a heap is or what O(n log n) means? Tap it for a plain definition, when to use it, and what it costs. When you're stuck coding, the AI coach reads your
                  code and replies with a question. It never writes the solution.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <h2 className="max-w-2xl text-3xl font-extrabold tracking-tight">It knows why you missed, not just that you did</h2>
          <p className="mt-2 max-w-[62ch] text-lg text-ink-2">
            Every attempt gets a diagnosis from which tests failed, what your plan said, how far down the hint ladder you went, and a one-tap correction if it guessed wrong. Tomorrow's warm-up is built from it.
          </p>
          <dl className="mt-8 grid gap-x-10 gap-y-5 md:grid-cols-2">
            {MISTAKES.map((m) => (
              <div key={m} className="border-l-[3px] border-rule pl-4">
                <dt className="font-bold">{MISTAKE_LABELS[m].label}</dt>
                <dd className="text-ink-2">{EXAMPLES[m]}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border-y border-rule bg-white">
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

        <section className="mx-auto max-w-6xl px-5 py-16">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-extrabold tracking-tight">A guarantee you can check</h2>
            <p className="mt-3 text-lg">
              Take a 30-minute baseline on brand-new problems. Practice 20 minutes a day for 6 weeks. Take the final on a different set of brand-new problems. If your score doesn't beat your baseline, you get your money back or 6 more weeks free.
            </p>
            <p className="mt-3 text-ink-2">
              We can't promise a job offer, and anyone who does is guessing. We can promise you'll get measurably better at problems you've never seen, measured the same way at the start and the end.
            </p>
            <Link href="/guarantee" className="btn btn-quiet mt-5">
              Read the terms
            </Link>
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
            </a>{" "}
            · © 2026
          </p>
        </div>
      </footer>
    </div>
  );
}
