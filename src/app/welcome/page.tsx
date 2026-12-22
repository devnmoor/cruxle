import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/ui";
import { WelcomeClient } from "./WelcomeClient";

export const metadata: Metadata = { title: "Your Sprint", robots: { index: false } };

export default function WelcomePage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-10">
        <Suspense>
          <WelcomeClient />
        </Suspense>
      </main>
    </>
  );
}
