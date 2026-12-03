import "server-only";
/**
 * The AI coach. It asks questions and gives graded hints; it never writes the
 * solution. Guardrails, in layers:
 *   1. The model never sees reference solutions (only the crux and hint ladder).
 *   2. The system prompt forbids code and full answers.
 *   3. Output is checked: code blocks, `def`, or long code-like lines are rejected
 *      and replaced with the next rung of the built-in hint ladder.
 *   4. No help at all on held-out assessment problems.
 * With no API key, every route falls back to deterministic logic.
 */
import Anthropic from "@anthropic-ai/sdk";
import { problemById, type Problem } from "@/lib/bank";

export const MODEL = process.env.CRUXLE_COACH_MODEL || "claude-haiku-5-5";

let client: Anthropic | null | undefined;
export function coachClient(): Anthropic | null {
  if (client === undefined) client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
  return client;
}

export function practiceProblem(id: unknown): Problem | null {
  if (typeof id !== "string") return null;
  const p = problemById[id];
  return p && p.pool === "practice" ? p : null;
}

export function clip(s: unknown, max: number): string {
  return typeof s === "string" ? s.slice(0, max) : "";
}

export async function ask(system: string, user: string, maxTokens = 300): Promise<string | null> {
  const c = coachClient();
  if (!c) return null;
  try {
    const res = await c.messages.create({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: user }],
    });
    const text = res.content
      .filter((b) => b.type === "text")
      .map((b) => (b as { text: string }).text)
      .join("\n")
      .trim();
    return text || null;
  } catch (err) {
    console.error("[coach] request failed:", (err as Error).message);
    return null;
  }
}

/** True if the text looks like it contains code or a solution. */
export function leaksCode(text: string, problem: Problem): boolean {
  if (/```/.test(text)) return true;
  if (/\bdef\s+\w+\s*\(/.test(text)) return true;
  if (new RegExp(`\\b${problem.fn}\\s*\\(`).test(text)) return true;
  const codeLike = text.split("\n").filter((l) => /^\s{2,}\S/.test(l) || /[=:]\s*$/.test(l.trim()) || /\b(for|while|if|return)\b.*[:=]/.test(l));
  return codeLike.length >= 3;
}

export function extractJson<T>(text: string | null): T | null {
  if (!text) return null;
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try {
    return JSON.parse(m[0]) as T;
  } catch {
    return null;
  }
}

export function problemContext(p: Problem): string {
  return [
    `Problem title: ${p.title}`,
    `Problem statement:\n${p.statement}`,
    `Intended pattern: ${p.pattern}`,
    `The crux (key insight): ${p.crux}`,
    `Built-in hint ladder (increasingly revealing):\n${p.hints.map((h, i) => `${i + 1}. ${h}`).join("\n")}`,
  ].join("\n\n");
}

// Very small in-memory rate limit. In production, replace with a shared store
// (e.g. Redis/Upstash) keyed by user id.
const buckets = new Map<string, { n: number; reset: number }>();
export function rateLimited(key: string, limit = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  b.n++;
  return b.n > limit;
}

export function clientKey(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
}
