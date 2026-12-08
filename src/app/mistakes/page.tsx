import type { Metadata } from "next";
import { AppHeader } from "@/components/ui";
import { MistakesClient } from "./MistakesClient";

export const metadata: Metadata = {
  title: "Your mistakes",
  description: "Every question you've missed, with statistics on what you struggle with, step-by-step explanations and short videos.",
};

export default function MistakesPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-8">
        <MistakesClient />
      </main>
    </>
  );
}
