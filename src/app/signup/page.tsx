import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/ui";
import { SignupClient } from "./SignupClient";

export const metadata: Metadata = { title: "Sign up", description: "Create a free Cruxle account to keep your progress, mistake log and notebook on every device." };

export default function SignupPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-md px-5 pb-20 pt-10">
        <Suspense>
          <SignupClient />
        </Suspense>
      </main>
    </>
  );
}
