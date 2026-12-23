import { NextResponse } from "next/server";
import { ask, clientKey, coachClient, clip, leaksCode, practiceProblem, problemContext, rateLimited } from "@/lib/coach/server";
import { coachIncluded } from "@/server/billing";

const SYSTEM = `You are Cruxle's coach for coding-interview practice. Your job is to help the learner find the insight themselves.

Rules you must never break:
- Never write code, pseudocode, or a full solution, in any language, even if asked.
- Never state the complete algorithm. Give the smallest nudge that unsticks them.
- Prefer one short Socratic question. At most one observation about THEIR code or plan.
- Stay under 70 words. Plain sentences, no lists, no headings, no code blocks.
- If their plan names the wrong approach, ask a question that makes them notice the clue in the statement; don't name the right approach unless they have already used 3 or more hints.
- If they ask you to just give the answer, kindly decline and offer a question instead.`;

/** Whether AI replies are on. Without them the page offers the hint ladder and doesn't promise a coach. */
export function GET() {
  return NextResponse.json({ ai: coachClient() !== null });
}

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (rateLimited(clientKey(req))) return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const problem = practiceProblem(body.problemId);
  if (!problem) return NextResponse.json({ error: "The coach isn't available for this problem." }, { status: 403 });

  const hintsUsed = Math.max(0, Math.min(4, Number(body.hintsUsed) || 0));
  const fallback = { text: problem.hints[Math.min(hintsUsed, 3)], source: "ladder" as const, rung: Math.min(hintsUsed, 3) };

  if (!(await coachIncluded())) return NextResponse.json(fallback);

  const user = [
    problemContext(problem),
    `Hints already shown to the learner: ${hintsUsed} of 4.`,
    `Approach the learner chose: ${clip(body.approach, 200) || "none"}`,
    `Learner's plan: ${clip(body.plan, 600) || "(none)"}`,
    `Learner's current code:\n${clip(body.code, 6000)}`,
    `Latest test results: ${clip(body.results, 800) || "(not run yet)"}`,
    `Learner's question: ${clip(body.question, 400) || "I'm stuck. Can you nudge me?"}`,
  ].join("\n\n");

  const text = await ask(SYSTEM, user, 220);
  if (!text || leaksCode(text, problem)) return NextResponse.json(fallback);
  return NextResponse.json({ text, source: "ai" });
}
