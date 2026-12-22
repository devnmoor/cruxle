import { NextResponse } from "next/server";
import { MISTAKES, type MistakeType } from "@/lib/bank";
import { ask, clientKey, clip, extractJson, practiceProblem, problemContext, rateLimited } from "@/lib/coach/server";
import { coachIncluded } from "@/server/billing";

const SYSTEM = `You review a learner's failed attempt at a coding-interview problem and name WHERE their thinking broke.
Pick exactly one label:
- misread: they misunderstood the statement or a constraint (strict vs non-strict, inclusive ends, distinctness, negatives allowed...)
- wrong_pattern: the overall approach can't work for this problem
- wrong_details: right approach, but the state, invariant, update rule or recurrence is wrong
- boundary: right logic, but off-by-one, empty input, single element, overflow or similar edge handling
- too_slow: correct results but the complexity is too high for the input limits
- couldnt_start: there's no real attempt at an algorithm yet
Explain in one sentence addressed to the learner, pointing at their code or plan. Never include code or the fix.
Reply with only JSON: {"mistake": "<label>", "confidence": number between 0 and 1, "explanation": "..."}`;

export async function POST(req: Request) {
  if (rateLimited(clientKey(req))) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const problem = practiceProblem(body.problemId);
  if (!problem || !(await coachIncluded())) return NextResponse.json({ mistake: null, source: "none" });

  const user = [
    problemContext(problem),
    `Approach the learner chose before coding: ${clip(body.approach, 200) || "none"}`,
    `Plan: ${clip(body.plan, 600) || "(none)"}`,
    `Code:\n${clip(body.code, 6000)}`,
    `Test summary: ${clip(body.results, 1200)}`,
  ].join("\n\n");
  const parsed = extractJson<{ mistake: string; confidence: number; explanation: string }>(await ask(SYSTEM, user, 200));
  if (!parsed || !MISTAKES.includes(parsed.mistake as MistakeType)) return NextResponse.json({ mistake: null, source: "none" });
  return NextResponse.json({
    mistake: parsed.mistake,
    confidence: Math.max(0, Math.min(1, Number(parsed.confidence) || 0)),
    explanation: clip(parsed.explanation, 300),
    source: "ai",
  });
}
