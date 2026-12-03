"use client";
import Link from "next/link";
import { useState } from "react";
import { problemById } from "@/lib/bank";
import { ThinkingPath, type PathAnswer } from "./ThinkingPath";

/**
 * A real thinking path, chosen because it's a near-miss: "consecutive days"
 * looks like a sliding window, and negative entries are the detail that rules it out.
 */
export function HeroDemo() {
  const [answers, setAnswers] = useState<PathAnswer[] | null>(null);
  const [key, setKey] = useState(0);
  const p = problemById["hm-prefix-a"];
  if (answers) {
    const tool = answers.find((a) => a.step === "tool");
    const clean = answers.every((a) => a.tries === 1);
    return (
      <div className="space-y-4">
        <p className="text-xl font-bold leading-snug">
          {clean
            ? "Four for four. You reasoned your way there instead of matching it to a problem you'd seen. That's the skill interviews test."
            : tool && tool.tries > 1
              ? "\"Consecutive\" makes it look like a sliding window, and that's the trap. Negative entries are the one detail that rules it out. Catching details like that on purpose is the whole skill."
              : "Notice which step slowed you down. Cruxle tracks that across every problem and gives you more practice on the step that breaks, not just the topic."}
        </p>
        <p className="text-ink-2">The Daily Crux gives you one of these every day. It's free and needs no account.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/daily" className="btn btn-primary">
            Play today's Daily Crux
          </Link>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={() => {
              setAnswers(null);
              setKey((k) => k + 1);
            }}
          >
            Try it again
          </button>
        </div>
      </div>
    );
  }
  return <ThinkingPath key={key} id={`demo-${key}`} title={p.title} statement={p.statement} steps={p.path!.steps} doneLabel="Done" onDone={setAnswers} />;
}
