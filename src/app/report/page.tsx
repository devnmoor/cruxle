import type { Metadata } from "next";
import { AppHeader } from "@/components/ui";
import { ReportClient } from "./ReportClient";

export const metadata: Metadata = { title: "Your Mistake Report", description: "Why you missed what you missed this week, ranked, and what to do about each one." };

export default function ReportPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-8">
        <ReportClient />
      </main>
    </>
  );
}
