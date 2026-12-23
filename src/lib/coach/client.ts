"use client";
/** Browser-side calls to the coach routes, each with an offline fallback. */
import { problemById, type MistakeType } from "@/lib/bank";
import { scoreInsight, type DebriefScore } from "@/lib/engine/debrief";

async function post<T>(path: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

let aiOn: Promise<boolean> | null = null;
/** Asked once per page load. */
export function coachAvailable(): Promise<boolean> {
  aiOn ??= fetch("/api/coach/hint")
    .then(async (r) => r.ok && ((await r.json()) as { ai: boolean }).ai)
    .catch(() => {
      aiOn = null;
      return false;
    });
  return aiOn;
}

export async function coachHint(args: {
  problemId: string;
  code: string;
  plan: string;
  approach: string | null;
  hintsUsed: number;
  results: string;
  question: string;
}): Promise<{ text: string; source: "ai" | "ladder" }> {
  const r = await post<{ text: string; source: "ai" | "ladder" }>("/api/coach/hint", args);
  if (r?.text) return r;
  const p = problemById[args.problemId];
  return { text: p.hints[Math.min(args.hintsUsed, 3)], source: "ladder" };
}

export async function coachDebrief(problemId: string, insight: string): Promise<DebriefScore & { source: string }> {
  const r = await post<DebriefScore & { source: string }>("/api/coach/debrief", { problemId, insight });
  if (r && typeof r.score === "number") {
    const local = scoreInsight(problemById[problemId], insight);
    return { ...local, ...r };
  }
  return { ...scoreInsight(problemById[problemId], insight), source: "keywords" };
}

export async function coachDiagnose(args: {
  problemId: string;
  code: string;
  plan: string;
  approach: string | null;
  results: string;
}): Promise<{ mistake: MistakeType; confidence: number; explanation: string } | null> {
  const r = await post<{ mistake: MistakeType | null; confidence: number; explanation: string }>("/api/coach/diagnose", args);
  return r && r.mistake ? { mistake: r.mistake, confidence: r.confidence, explanation: r.explanation } : null;
}
