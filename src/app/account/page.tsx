import type { Metadata } from "next";
import { AppHeader } from "@/components/ui";
import { AccountClient } from "./AccountClient";

export const metadata: Metadata = { title: "Your account", description: "Your Cruxle account: name, sign-in, your data." };

export default function AccountPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-2xl px-5 pb-20 pt-10">
        <AccountClient />
      </main>
    </>
  );
}
