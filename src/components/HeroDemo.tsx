"use client";
import Link from "next/link";
import { useState } from "react";
import { spotById } from "@/lib/bank";
import { SpotCard, type SpotResult } from "./SpotCard";

/** A real Spot the pattern item, chosen because it's a near-miss: it looks like a sliding window. */
export function HeroDemo() {
  const [result, setResult] = useState<SpotResult | null>(null);
  const [key, setKey] = useState(0);
  const item = spotById["sp-hm-3"];
  if (result) {
    return (
      <div className="space-y-4">
        <p className="text-xl font-bold leading-snug">
          {result.chosen === result.pattern
            ? "You saw past the obvious answer. Most of interview prep is learning to do that on purpose."
            : "It looks like a sliding window, and that's the trap. Noticing the one detail that rules it out is the whole skill."}
        </p>
        <p className="text-ink-2">The Daily Crux gives you five of these every day. It's free and needs no account.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/daily" className="btn btn-primary">
            Play today's Daily Crux
          </Link>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              setResult(null);
              setKey((k) => k + 1);
            }}
          >
            Try it again
          </button>
        </div>
      </div>
    );
  }
  return <SpotCard key={key} item={item} onDone={setResult} nextLabel="Done" />;
}
