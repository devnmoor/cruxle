import type { Metadata } from "next";
import { parseResultCode } from "@/lib/engine/daily";
import { DailyClient } from "./DailyClient";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Shared links (/daily?r=42-GGYBG-98) unfurl as an image of that player's grid. */
export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const r = (await searchParams).r;
  const parsed = parseResultCode(r);
  const score = parsed ? parsed.tiles.filter((t) => t !== "B").length : 0;
  const title = parsed ? `Daily Crux #${parsed.number}: ${score}/${parsed.tiles.length}` : "Daily Crux";
  const description = "Five coding problems you haven't seen. Pick the approach and the clue that gives it away. Two minutes, free, no account.";
  const image = `/api/og${parsed ? `?r=${encodeURIComponent(r as string)}` : ""}`;
  return {
    title,
    description,
    openGraph: { title, description, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

export default function DailyPage() {
  return <DailyClient />;
}
