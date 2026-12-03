import Link from "next/link";
import { AppHeader } from "@/components/ui";
import { GUARANTEE } from "@/lib/engine/guarantee";

export const metadata = { title: "The Cruxle Guarantee" };

export default function GuaranteePage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-2xl space-y-6 px-5 pb-20 pt-10 text-[1.05rem]">
        <h1 className="text-4xl font-extrabold tracking-tight">The Cruxle Guarantee</h1>
        <p className="text-lg">
          Take the baseline, practice {GUARANTEE.minutesPerDay} minutes a day for 6 weeks, then take the final test. If your final score on brand-new problems doesn't beat your baseline score, you get a full refund or another 6 weeks free. Your choice.
        </p>

        <h2 className="pt-2 text-xl font-bold">What we promise, and what we don't</h2>
        <p>
          No app can honestly promise a job offer: interviews are noisy, and the outcome depends on things outside your practice. What Cruxle promises is measurable improvement on problems you've never seen, measured the same way at the start and the end.
        </p>

        <h2 className="pt-2 text-xl font-bold">The work that counts</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The program is {GUARANTEE.programDays} days long, starting the day you take the baseline.</li>
          <li>A day counts when you log {GUARANTEE.minutesPerDay} active minutes. Active means the app is on screen and you're interacting with it; leaving it open doesn't count.</li>
          <li>Once a week, a {GUARANTEE.busyDayMinutes}-minute busy-day session counts as a full day.</li>
          <li>You get {GUARANTEE.maxRepairs} streak repairs for days you miss.</li>
        </ul>

        <h2 className="pt-2 text-xl font-bold">How the score is measured</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The baseline and the final use problems that never appear in practice, at matched difficulty. Half of learners get set A first and set B last, the other half the reverse.</li>
          <li>Both are timed, with hints and pasting turned off.</li>
          <li>Your score combines coding problems solved (with small partial credit) and read-and-plan questions.</li>
          <li>If your week-1 check-in is far above your baseline (more than {GUARANTEE.baselineJumpPoints} points), the check-in becomes your baseline, so there's nothing to gain from holding back on Day 1.</li>
        </ul>

        <h2 className="pt-2 text-xl font-bold">Claiming it</h2>
        <p>If your final score doesn't beat your baseline and every program day counted, choose a refund or 6 more free weeks from the final test's result page. A refund is a full refund, with no other conditions than the ones on this page.</p>

        <p className="rounded-lg bg-amber-wash px-4 py-3 text-[0.95rem]">
          These terms describe how the guarantee works in the product. Before payments launch, the final wording will be reviewed by a lawyer and the thresholds set from pilot results.
        </p>
        <Link href="/start" className="btn btn-primary">
          Take the baseline
        </Link>
      </main>
    </>
  );
}
