import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/ui";
import { ExplainClient } from "./ExplainClient";

export const metadata: Metadata = { title: "Step by step", description: "A question you missed, explained step by step and as a short video." };

export default function ExplainPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-4xl px-5 pb-20 pt-6">
        <Suspense>
          <ExplainClient />
        </Suspense>
      </main>
    </>
  );
}
