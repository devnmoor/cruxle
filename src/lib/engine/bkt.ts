/**
 * Bayesian Knowledge Tracing (Corbett & Anderson, 1994).
 *
 * Each skill keeps P(learned). After every observation we apply Bayes' rule with
 * slip/guess probabilities, then the chance of learning from the practice step.
 * Skills in Cruxle:
 * Skills are listed on SkillId below.
 */
import type { MistakeType, PatternId } from "@/lib/bank";

export interface BktParams {
  pInit: number;
  pLearn: number;
  pSlip: number;
  pGuess: number;
}

export interface BktState {
  pL: number;
  n: number; // observations
  correct: number;
  lastAt?: string; // ISO time of last observation
}

export type StepSkill = "brute" | "budget" | "bottleneck";
/**
 * recognize:<pattern>  picks an approach that fits (the tool step of a thinking path)
 * implement:<pattern>  codes a solution
 * step:<kind>          a thinking habit across all patterns (brute force, budget, bottleneck)
 * avoid:<mistake>      finishes an attempt without that mistake
 */
export type SkillId = `recognize:${PatternId}` | `implement:${PatternId}` | `avoid:${MistakeType}` | `step:${StepSkill}`;

export const PARAMS: Record<"recognize" | "implement" | "avoid" | "step", BktParams> = {
  // About 4 options, several of which can be right: guessing is easier than with labels.
  recognize: { pInit: 0.2, pLearn: 0.12, pSlip: 0.08, pGuess: 0.3 },
  step: { pInit: 0.25, pLearn: 0.1, pSlip: 0.08, pGuess: 0.3 },
  implement: { pInit: 0.12, pLearn: 0.15, pSlip: 0.15, pGuess: 0.08 },
  avoid: { pInit: 0.5, pLearn: 0.08, pSlip: 0.12, pGuess: 0.35 },
};

export function paramsFor(skill: SkillId): BktParams {
  return PARAMS[skill.split(":")[0] as keyof typeof PARAMS];
}

export function initial(skill: SkillId): BktState {
  return { pL: paramsFor(skill).pInit, n: 0, correct: 0 };
}

export function update(state: BktState, correct: boolean, params: BktParams, at?: string): BktState {
  const { pL } = state;
  const { pSlip, pGuess, pLearn } = params;
  const posterior = correct
    ? (pL * (1 - pSlip)) / (pL * (1 - pSlip) + (1 - pL) * pGuess)
    : (pL * pSlip) / (pL * pSlip + (1 - pL) * (1 - pGuess));
  const next = posterior + (1 - posterior) * pLearn;
  return {
    pL: Math.min(0.995, Math.max(0.005, next)),
    n: state.n + 1,
    correct: state.correct + (correct ? 1 : 0),
    lastAt: at ?? state.lastAt,
  };
}

/** Probability the learner answers the next item for this skill correctly. */
export function pCorrect(state: BktState, params: BktParams): number {
  return state.pL * (1 - params.pSlip) + (1 - state.pL) * params.pGuess;
}

/** Mastery buckets used in the UI. */
export function band(pL: number): "new" | "shaky" | "solid" | "mastered" {
  if (pL < 0.35) return "new";
  if (pL < 0.65) return "shaky";
  if (pL < 0.9) return "solid";
  return "mastered";
}
