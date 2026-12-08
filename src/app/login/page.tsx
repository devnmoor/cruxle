import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/ui";
import { LoginClient } from "./LoginClient";

export const metadata: Metadata = { title: "Log in", description: "Log in to keep your Cruxle progress, mistake log and notebook on every device." };

export default function LoginPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-md px-5 pb-20 pt-10">
        <Suspense>
          <LoginClient />
        </Suspense>
      </main>
    </>
  );
}
