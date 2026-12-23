import type { Metadata } from "next";
import Link from "next/link";
import { BuySprint } from "@/components/Sprint";
import { AppHeader } from "@/components/ui";
import { FREE_SESSIONS_PER_WEEK, paymentsOn, priceLabel, SPRINT } from "@/lib/plan";

export const metadata: Metadata = { title: "Pricing", description: "Start free. The Sprint is six weeks of full access, paid once." };

const weeks = SPRINT.days / 7;

const ROWS: [string, string, string][] = [
  ["20-minute sessions", `${FREE_SESSIONS_PER_WEEK} a week`, "Unlimited"],
  ["Where each miss broke", "From your test results", "The coach also reads your code"],
  ["Hints when you're stuck", "Built-in hints", "The coach asks about your code"],
  ["Weekly Mistake Report", "Top finding", "Every finding and what to redo"],
  ["Baseline on unseen problems", "Included", "Included"],
  ["Final test on unseen problems", "Not included", "Included"],
  ["Daily Crux, mistake log, notebook", "Included", "Included"],
];

export default function PricingPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-4xl space-y-12 px-5 pb-20 pt-10">
        <section className="grid items-end gap-8 md:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
          <div>
            <h1 className="text-4xl font-extrabold tracking-tight">You don't need more problems. You need to know why you miss them.</h1>
            <p className="mt-4 max-w-[52ch] text-lg text-ink-2">
              The Sprint is {weeks} weeks of daily practice built around your own mistakes, with a test on unseen problems before and after.
            </p>
          </div>
          {paymentsOn ? (
            <div className="sheet-plain px-6 py-6">
              <p className="font-bold">The Sprint</p>
              <p className="text-5xl font-extrabold tracking-tight">{priceLabel()}</p>
              <p className="mt-1 text-ink-2">Paid once for {weeks} weeks. It never renews.</p>
              <BuySprint className="mt-4" />
              <p className="mt-3 text-sm text-ink-2">Full refund within {SPRINT.refundDays} days, for any reason.</p>
            </div>
          ) : (
            <div className="sheet-plain px-6 py-6">
              <p className="text-xl font-extrabold">Everything is free right now</p>
              <p className="mt-1 text-ink-2">The Sprint isn't for sale yet, so nothing is limited.</p>
              <Link href="/today" className="btn btn-primary mt-4">
                Open the app
              </Link>
            </div>
          )}
        </section>

        {paymentsOn && (
          <section aria-labelledby="compare">
            <h2 id="compare" className="text-2xl font-extrabold tracking-tight">
              Free and Sprint, side by side
            </h2>
            <div className="mt-4">
              <table className="w-full table-fixed text-left text-[0.95rem] sm:text-base">
                <thead>
                  <tr className="border-b border-rule text-ink-2">
                    <th className="py-2 pr-4 font-semibold">
                      <span className="sr-only">Feature</span>
                    </th>
                    <th className="py-2 pr-3 font-semibold">Free</th>
                    <th className="py-2 font-semibold">Sprint</th>
                  </tr>
                </thead>
                <tbody>
                  {ROWS.map(([what, free, sprint]) => (
                    <tr key={what} className="border-b border-grid align-top">
                      <th scope="row" className="py-3 pr-3 font-semibold">
                        {what}
                      </th>
                      <td className="py-3 pr-3 text-ink-2">{free}</td>
                      <td className="py-3">{sprint}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="max-w-2xl space-y-5">
          <h2 className="text-2xl font-extrabold tracking-tight">Before you decide</h2>
          <div>
            <h3 className="font-bold">What does it cover?</h3>
            <p className="text-ink-2">
              Coding problems in Python across 8 patterns: two pointers, sliding window, hash maps, binary search, BFS and DFS, heaps, intervals, and 1-D dynamic programming. System design and other languages aren't in it yet.
            </p>
          </div>
          <div>
            <h3 className="font-bold">Will it get me a job?</h3>
            <p className="text-ink-2">
              No app can promise that. You take a test on unseen problems on day 1 and a matched one after week 6, so you can see for yourself what changed.{" "}
              <Link href="/measurement" className="font-semibold text-cobalt underline-offset-4 hover:underline">
                How the tests work
              </Link>
            </p>
          </div>
          {paymentsOn && (
            <div>
              <h3 className="font-bold">What happens after {weeks} weeks?</h3>
              <p className="text-ink-2">You go back to the free plan. You keep your progress, mistake log and notebook, and you can still take the final test. You aren't charged again.</p>
            </div>
          )}
        </section>
      </main>
    </>
  );
}
