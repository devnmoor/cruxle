import type { Metadata } from "next";
import { AppHeader } from "@/components/ui";
import { NotebookClient } from "./NotebookClient";

export const metadata: Metadata = { title: "Notebook", description: "The step-by-step explanations you saved, with your own notes." };

export default function NotebookPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-4xl px-5 pb-20 pt-8">
        <NotebookClient />
      </main>
    </>
  );
}
