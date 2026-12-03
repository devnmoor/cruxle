/**
 * Debrief: "the trick was ___".
 *
 * The AI coach compares the learner's sentence with the intended crux when an
 * API key is configured. This keyword scorer is the offline fallback (and a
 * sanity check on the model): it looks for the problem's crux keywords.
 */
import { patternById, type Problem } from "@/lib/bank";

export interface DebriefScore {
  score: number; // 0-1
  matched: string[];
  missing: string[];
  verdict: "nailed" | "close" | "missed";
  feedback: string;
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9+\-*/<>=\[\]\s.]/g, " ").replace(/\s+/g, " ").trim();
}

export function scoreInsight(problem: Problem, insight: string): DebriefScore {
  const text = ` ${norm(insight)} `;
  const words = text.trim().split(" ").filter(Boolean);
  const keywords = problem.cruxKeywords.map(norm);
  const matched: string[] = [];
  const missing: string[] = [];
  for (const k of keywords) {
    // Match whole phrases, allowing simple plural/verb endings.
    const stem = k.replace(/(ing|ed|es|s)$/, "");
    if (text.includes(` ${k}`) || (stem.length >= 3 && text.includes(` ${stem}`))) matched.push(k);
    else missing.push(k);
  }
  const patternName = norm(patternById[problem.pattern].name);
  const namedPattern = text.includes(patternName.split(" / ")[0]) || text.includes(patternName.replace(/ /g, "")) ? 1 : 0;
  let score = Math.min(1, (matched.length + 0.5 * namedPattern) / Math.min(3, keywords.length));
  if (words.length < 4) score *= 0.5; // "two pointers" alone isn't an insight
  score = Math.round(score * 100) / 100;
  const verdict = score >= 0.75 ? "nailed" : score >= 0.4 ? "close" : "missed";
  const feedback =
    verdict === "nailed"
      ? "That's the crux. Saying it in one sentence is what makes it stick."
      : verdict === "close"
        ? "Close. Compare your sentence with the crux below: the piece you're missing is usually *why* the move is safe."
        : "The insight is different from what you wrote. Read the crux below; it'll come back as a warm-up question soon.";
  return { score, matched, missing, verdict, feedback };
}
