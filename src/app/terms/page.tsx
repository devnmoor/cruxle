import type { Metadata } from "next";
import Link from "next/link";
import { AppHeader } from "@/components/ui";
import { paymentsOn, priceLabel, SPRINT, SUPPORT_EMAIL } from "@/lib/plan";

/** Prices and refunds appear only once something is for sale. */
const TITLE = paymentsOn ? "Terms and refunds" : "Terms";

export const metadata: Metadata = { title: TITLE };

export default function TermsPage() {
  const weeks = SPRINT.days / 7;
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-2xl space-y-5 px-5 pb-20 pt-10 text-[1.05rem]">
        <h1 className="text-4xl font-extrabold tracking-tight">{TITLE}</h1>
        <p className="text-ink-2">Last updated December 23, 2026. Cruxle is run by Nora Moor.</p>

        {paymentsOn ? (
          <>
            <h2 className="pt-2 text-xl font-bold">The Sprint</h2>
            <p>
              The Sprint costs {priceLabel()} in US dollars. It's one payment for {weeks} weeks of full access, starting when you pay. It doesn't renew. If you buy another while one is running, the new one starts when the current one ends.
            </p>

            <h2 id="refunds" className="pt-2 text-xl font-bold">
              Refunds
            </h2>
            <p>
              You can get a full refund within {SPRINT.refundDays} days of paying, for any reason. {SUPPORT_EMAIL ? <>Email <a className="font-semibold text-cobalt" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> from the address on your account.</> : "Contact us from the address on your account."} Full access ends when the refund is made. This doesn't limit any right to a refund the law gives you.
            </p>
          </>
        ) : (
          <>
            <h2 className="pt-2 text-xl font-bold">What it costs</h2>
            <p>Cruxle is free right now. Nothing is for sale, and we don't ask for payment details. If that changes, we'll update this page first, and you'll only pay if you choose to buy something.</p>
          </>
        )}

        <h2 className="pt-2 text-xl font-bold">What we don't promise</h2>
        <p>Cruxle is practice. We don't promise a job, an interview, or a particular score. The coach uses AI and can be wrong; you can correct any diagnosis it gives you.</p>

        <h2 className="pt-2 text-xl font-bold">Your account</h2>
        <p>One account is for one person. You must be at least 13 to have an account{paymentsOn && ", and at least 18 to buy the Sprint, or have a parent or guardian buy it for you"}. Don't copy or resell the problems, or try to break or overload the service.</p>

        <h2 className="pt-2 text-xl font-bold">Changes</h2>
        <p>
          {paymentsOn
            ? "If these terms change, the new version applies to purchases made after the change. If Cruxle shuts down during your Sprint, you'll be refunded for the time you have left."
            : "Cruxle is new, so features may change or stop working. If these terms change, the date at the top changes too."}
        </p>

        <p>
          See also the <Link href="/privacy" className="font-semibold text-cobalt underline-offset-4 hover:underline">privacy page</Link>.
        </p>
      </main>
    </>
  );
}
