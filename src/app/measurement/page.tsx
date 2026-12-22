import Link from "next/link";
import { AppHeader } from "@/components/ui";
import { GUARANTEE } from "@/lib/engine/guarantee";

export const metadata = { title: "How Cruxle measures improvement" };

export default function MeasurementPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-2xl space-y-6 px-5 pb-20 pt-10 text-[1.05rem]">
        <h1 className="text-4xl font-extrabold tracking-tight">How Cruxle measures improvement</h1>
        <p className="text-lg">You take a test on day 1 and a matched one after week 6. Both use problems you've never seen, so the difference shows what you learned rather than what you memorized.</p>

        <h2 className="pt-2 text-xl font-bold">The two tests</h2>
        <ul className="list-disc space-y-1.5 pl-5">
          <li>The baseline and the final use problems that never appear in practice, at matched difficulty. Half of learners get set A first and set B last, the other half the reverse.</li>
          <li>Both are timed, with hints and pasting turned off, and graded on the server.</li>
          <li>Your score combines coding problems solved (with small partial credit) and read-and-plan questions.</li>
          <li>If your week-1 check-in is more than {GUARANTEE.baselineJumpPoints} points above your baseline, the check-in becomes your baseline. One bad first day won't make your progress look bigger than it is.</li>
        </ul>

        <h2 className="pt-2 text-xl font-bold">The six weeks between them</h2>
        <p>
          The plan is {GUARANTEE.minutesPerDay} active minutes a day for {GUARANTEE.programDays} days. Active means the app is on screen and you're using it. The final opens on day {GUARANTEE.programDays} even if you missed some.
        </p>

        <h2 className="pt-2 text-xl font-bold">What we don't know yet</h2>
        <p>
          Cruxle is new, so there are no published results showing how much people improve. We can't tell you a typical gain, and we don't promise a score or a job offer.
        </p>
        <Link href="/start" className="btn btn-primary">
          Take the baseline
        </Link>
      </main>
    </>
  );
}
