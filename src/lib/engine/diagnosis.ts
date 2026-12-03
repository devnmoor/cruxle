/**
 * Turns an attempt into a single mistake label: where the thinking broke.
 *
 * Signals (in priority order):
 *   1. the learner's one-tap self-report (they can always correct us)
 *   2. the AI coach's code review, when available and confident
 *   3. automatic rules from: declared plan vs the real pattern, which test
 *      categories failed, timeouts, hint usage, and whether code ever ran
 */
import type { MistakeType, PatternId, TestCategory, Verdict } from "@/lib/bank";

export interface TestOutcome {
  cat: TestCategory;
  status: "passed" | "wrong" | "error" | "timeout" | "ran";
}

export interface AttemptSignals {
  pattern: PatternId;
  /** Verdict of the approach the learner picked before coding (tool step), if any. */
  toolVerdict?: Verdict | null;
  solved: boolean;
  hintsUsed: number; // 0-4
  codeChanged: boolean; // false if the starter was never edited meaningfully
  everRan: boolean;
  lastOutcomes: TestOutcome[]; // results of the final submission (or last run)
  onlySyntaxErrors: boolean; // every run failed to even load
  selfReport?: MistakeType | null;
  coach?: { mistake: MistakeType; confidence: number } | null;
}

export interface Diagnosis {
  mistake: MistakeType | null;
  source: "self" | "coach" | "auto" | "none";
  reasons: string[];
}

const EDGE_CATS: TestCategory[] = ["edge", "duplicates", "negatives"];

export function autoDiagnose(s: AttemptSignals): Diagnosis {
  const reasons: string[] = [];

  if (s.solved) {
    // Solved, but leaning on the "pattern" rung of the hint ladder after a wrong plan
    // means recognition was the gap.
    if (s.hintsUsed >= 3 && s.toolVerdict === "no") {
      reasons.push("You solved it after the hints revealed the approach, and the one you picked first wouldn't have worked.");
      return { mistake: "wrong_pattern", source: "auto", reasons };
    }
    return { mistake: null, source: "none", reasons: ["Solved."] };
  }

  if (!s.codeChanged || !s.everRan || s.onlySyntaxErrors) {
    reasons.push(!s.codeChanged ? "The starter code was never really changed." : "No version of the code ran successfully.");
    return { mistake: "couldnt_start", source: "auto", reasons };
  }

  if (s.toolVerdict === "no") {
    reasons.push("Your first pick for the approach couldn't solve this problem, so recognizing what it needs is the gap to close.");
    return { mistake: "wrong_pattern", source: "auto", reasons };
  }

  const failed = s.lastOutcomes.filter((o) => o.status !== "passed");
  const passedBasic = s.lastOutcomes.filter((o) => o.cat === "basic").every((o) => o.status === "passed");
  const failedCats = new Set(failed.map((o) => o.cat));

  if (failed.length > 0 && failed.every((o) => o.cat === "large")) {
    reasons.push("Every regular test passed, but the large input ran out of time.");
    return { mistake: "too_slow", source: "auto", reasons };
  }
  if (passedBasic && failedCats.has("constraint")) {
    reasons.push("The main examples pass, but a test built around a stated constraint fails.");
    return { mistake: "misread", source: "auto", reasons };
  }
  if (passedBasic && failed.length > 0 && failed.every((o) => EDGE_CATS.includes(o.cat) || o.cat === "large")) {
    reasons.push("The main examples pass, but edge cases (empty input, one item, repeats or negatives) fail.");
    return { mistake: "boundary", source: "auto", reasons };
  }
  if (s.hintsUsed >= 4) {
    reasons.push("You needed the full pseudocode and still didn't finish.");
    return { mistake: "couldnt_start", source: "auto", reasons };
  }
  reasons.push("Your approach matches the pattern, but the main examples fail, so a detail of the state or update is off.");
  return { mistake: "wrong_details", source: "auto", reasons };
}

export function diagnose(s: AttemptSignals): Diagnosis {
  if (s.selfReport) {
    return { mistake: s.selfReport, source: "self", reasons: ["You tagged this yourself."] };
  }
  const auto = autoDiagnose(s);
  if (s.coach && s.coach.confidence >= 0.7 && !s.solved) {
    // The coach reads the code, so it's better at telling "misread" from "wrong details";
    // tests are better at "too slow" and "boundary".
    if (auto.mistake !== "too_slow" && auto.mistake !== "couldnt_start") {
      return { mistake: s.coach.mistake, source: "coach", reasons: ["The coach reviewed your code.", ...auto.reasons] };
    }
  }
  return auto;
}
