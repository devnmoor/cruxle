"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Explanation } from "@/components/explain/Explanation";
import { useHydrated } from "@/lib/store";

export function ExplainClient() {
  const params = useSearchParams();
  const hydrated = useHydrated();
  const key = params.get("q") ?? "";
  const view = params.get("view") === "video" ? "video" : "steps";
  const from = params.get("from");
  const back = from === "notebook" ? { href: "/notebook", label: "Back to your notebook" } : { href: "/mistakes", label: "Back to your mistakes" };
  if (!hydrated) return null;
  return (
    <div className="space-y-4">
      <Link href={back.href} className="inline-block text-sm font-semibold text-cobalt underline-offset-4 hover:underline">
        ← {back.label}
      </Link>
      <Explanation key={key} qkey={key} view={view} />
    </div>
  );
}
