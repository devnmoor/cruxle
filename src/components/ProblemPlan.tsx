"use client";
/**
 * Planning the session's main problem before coding. How much help you get
 * fades with your level in that pattern:
 *   guided       all four steps, multiple choice, with feedback
 *   lighter      say your approach in your own words, then check budget and tool
 *   independent  say your approach, pick the tool; the full walk-through on request
 */
import { useState } from "react";
import type { Problem } from "@/lib/bank";
import type { ScaffoldLevel } from "@/lib/engine/planner";
import type { ApproachPlan } from "./ProblemWorkspace";
import { ThinkingPath, type PathAnswer } from "./ThinkingPath";
import { RichText } from "./ui";

const LEVEL_NOTE: Record<ScaffoldLevel, string> = {
  0: "Guided: we'll walk all four steps together, the way you'd talk it through in an interview.",
  1: "You've got the basics of this pattern, so less help: say your approach first, then check it.",
  2: "You're strong on this pattern: say your approach, pick the tool, and code. The full walk-through is there if you want it.",
};

export function ProblemPlan({
  problem,
  level,
  onReady,
}: {
  problem: Problem;
  level: ScaffoldLevel;
  onReady: (approach: ApproachPlan, answers: PathAnswer[]) => void;
}) {
  const path = problem.path!;
  const [guided, setGuided] = useState(level === 0);
  const [own, setOwn] = useState("");
  const [saidAloud, setSaidAloud] = useState(false);
  const [wrote, setWrote] = useState(level === 0);

  const steps = guided ? path.steps : path.steps.filter((s) => (level === 1 ? s.kind === "budget" || s.kind === "tool" : s.kind === "tool"));

  function done(answers: PathAnswer[]) {
    const pickText = (kind: string) => {
      const st = path.steps.find((s) => s.kind === kind)!;
      const a = answers.find((x) => x.step === kind);
      const ok = a ? a.picks.find((i) => st.options[i]?.ok) : undefined;
      return ok !== undefined ? st.options[ok].text : null;
    };
    const tool = pickText("tool");
    const tool0 = answers.find((a) => a.step === "tool");
    const ownWords = own.trim() || (saidAloud ? "(explained out loud)" : "");
    const pathWords = [pickText("bottleneck"), tool].filter(Boolean).join(". ");
    onReady({ plan: ownWords || pathWords, tool, toolVerdict: tool0?.verdict ?? null }, answers);
  }

  const heading = (
    <div>
      <h2 className="text-2xl font-extrabold tracking-tight">{problem.title}</h2>
      <p className="mt-1 text-ink-2">{guided && level !== 0 ? "Full walk-through: every step, with feedback." : LEVEL_NOTE[level]}</p>
    </div>
  );

  if (!wrote) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {heading}
        <div className="sheet px-5 py-5 sm:px-6">
          <RichText text={problem.statement} terms className="text-[1.08rem] leading-relaxed" />
        </div>
        <div>
          <label htmlFor="own-plan" className="mb-2 block text-lg font-bold">
            How would you solve it? A sentence or two.
          </label>
          <textarea
            id="own-plan"
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            rows={3}
            placeholder="The obvious way is ___, which is too slow because ___. Instead I'll ___."
            className="w-full rounded-md border border-rule bg-white px-3 py-2.5 text-[1rem] focus:border-cobalt focus:outline-none"
          />
          <label className="mt-2 flex items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={saidAloud} onChange={(e) => setSaidAloud(e.target.checked)} />I said it out loud instead
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-primary" disabled={own.trim().length < 12 && !saidAloud} onClick={() => setWrote(true)}>
            Check my plan
          </button>
          <button
            type="button"
            className="text-sm font-semibold text-cobalt underline-offset-4 hover:underline"
            onClick={() => {
              setGuided(true);
              setWrote(true);
            }}
          >
            I'm not sure. Walk me through it
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <ThinkingPath
        key={guided ? "full" : "short"}
        id={`${problem.id}-${guided ? "full" : "short"}`}
        statement={problem.statement}
        steps={steps}
        mode="learn"
        doneLabel="Start coding"
        onDone={done}
        header={
          <div className="space-y-3">
            {heading}
            {(own.trim() || saidAloud) && (
              <p className="rounded-md border-l-4 border-cobalt bg-white px-3 py-2 text-[0.95rem]">
                <span className="font-semibold">Your plan:</span> {own.trim() || "explained out loud"}
              </p>
            )}
            {!guided && (
              <button type="button" className="text-sm font-semibold text-cobalt underline-offset-4 hover:underline" onClick={() => setGuided(true)}>
                Show every step instead
              </button>
            )}
          </div>
        }
      />
    </div>
  );
}
