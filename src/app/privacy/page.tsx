import type { Metadata } from "next";
import { AppHeader } from "@/components/ui";
import { paymentsOn, SUPPORT_EMAIL } from "@/lib/plan";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-2xl space-y-5 px-5 pb-20 pt-10 text-[1.05rem]">
        <h1 className="text-4xl font-extrabold tracking-tight">Privacy</h1>
        <p className="text-ink-2">Last updated December 23, 2026.</p>
        <p className="text-lg">We keep what the app needs to work. We don't sell it or use it for ads.</p>

        <h2 className="pt-2 text-xl font-bold">Without an account</h2>
        <p>Your progress stays in your browser. Your Python code runs there too.</p>

        <h2 className="pt-2 text-xl font-bold">With an account</h2>
        <p>We store your name, email, practice history, mistake log, notebook and test scores so they follow you between devices. Supabase hosts this data and handles logging in.</p>

        <h2 className="pt-2 text-xl font-bold">When the AI coach helps</h2>
        <p>Your code, plan, test results, questions and one-sentence takeaway for that problem are sent to Anthropic, whose AI model writes the reply. Your name and email aren't included. Don't put personal details in your code or notes to the coach.</p>

        {paymentsOn && (
          <>
            <h2 className="pt-2 text-xl font-bold">When you pay</h2>
            <p>Stripe takes the payment. We never see your card number. We keep a record of what you bought, when, and for how much.</p>
          </>
        )}

        <h2 className="pt-2 text-xl font-bold">Deleting your data</h2>
        <p>
          You can download your data or delete your account from the account page. Deleting removes your progress and scores. {paymentsOn && "The sales record stays, without a link to your account, and Stripe keeps its own payment records."}
          {SUPPORT_EMAIL && <> Questions: <a className="font-semibold text-cobalt" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</>}
        </p>
      </main>
    </>
  );
}
