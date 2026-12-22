import { NextResponse } from "next/server";
import { scoreInsight } from "@/lib/engine/debrief";
import { ask, clientKey, clip, extractJson, practiceProblem, rateLimited } from "@/lib/coach/server";
import { coachIncluded } from "@/server/billing";

const SYSTEM = `You grade one sentence a learner wrote after solving (or attempting) a coding problem: "The trick was ___".
Compare it with the intended crux. Judge the IDEA, not the wording: synonyms and different phrasing are fine.
Score 1.0 if it captures why the approach works; 0.5 if it names the right technique but misses why it's valid; 0 if it's a different or vague idea.
Reply with only JSON: {"score": number, "verdict": "nailed" | "close" | "missed", "feedback": "one or two sentences, warm and specific, no code"}`;

export async function POST(req: Request) {
  if (rateLimited(clientKey(req))) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const problem = practiceProblem(body.problemId);
  if (!problem) return NextResponse.json({ error: "Unknown problem." }, { status: 400 });
  const insight = clip(body.insight, 500);
  const fallback = { ...scoreInsight(problem, insight), source: "keywords" as const };
  if (!insight.trim() || !(await coachIncluded())) return NextResponse.json(fallback);

  const text = await ask(SYSTEM, `Problem: ${problem.title}\nIntended crux: ${problem.crux}\nLearner wrote: "The trick was ${insight}"`, 200);
  const parsed = extractJson<{ score: number; verdict: string; feedback: string }>(text);
  if (!parsed || typeof parsed.score !== "number" || !["nailed", "close", "missed"].includes(parsed.verdict)) {
    return NextResponse.json(fallback);
  }
  return NextResponse.json({
    score: Math.max(0, Math.min(1, parsed.score)),
    verdict: parsed.verdict,
    feedback: clip(parsed.feedback, 400),
    source: "ai",
  });
}
