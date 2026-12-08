import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader } from "@/components/ui";
import { PasswordClient } from "./PasswordClient";

export const metadata: Metadata = { title: "Set a password" };

export default function PasswordPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-md px-5 pb-20 pt-10">
        <Suspense>
          <PasswordClient />
        </Suspense>
      </main>
    </>
  );
}
