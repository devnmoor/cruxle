import type { Metadata } from "next";
import { AppHeader } from "@/components/ui";
import { ToolboxClient } from "./ToolboxClient";

export const metadata: Metadata = {
  title: "Toolbox",
  description: "Plain definitions of the data structures, techniques and running times that come up in coding interviews: what each is, when to use it, and what it costs.",
};

export default function ToolboxPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-8">
        <ToolboxClient />
      </main>
    </>
  );
}
