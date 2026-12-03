"use client";
/**
 * Locked test mode for the Day 1 baseline, weekly check-ins and the week-6 final:
 * timed, no hints, no pasting, hidden tests. Read-and-plan items come first,
 * then the coding problems, all on one clock.
 */
import { useEffect, useRef, useState } from "react";
import { problemById, spotById } from "@/lib/bank";
import type { ProblemOutcome, SpotOutcome } from "@/lib/engine/scoring";
import { useActiveTime } from "@/lib/useActiveTime";
import { ProblemWorkspace, type WorkspaceResult } from "./ProblemWorkspace";
import { SpotCard, type SpotResult } from "./SpotCard";
import { clock } from "./ui";

export interface AssessmentOutcome {
  problems: ProblemOutcome[];
  spot: SpotOutcome[];
  spotRaw: SpotResult[];
  workspaces: { id: string; result: WorkspaceResult }[];
}

export function AssessmentRunner({
  title,
  intro,
  spotIds,
  problemIds,
  minutes,
  onComplete,
}: {
  title: string;
  intro: React.ReactNode;
  spotIds: string[];
  problemIds: string[];
  minutes: number;
  onComplete: (o: AssessmentOutcome) => void;
}) {
  const [stage, setStage] = useState<"intro" | "spot" | "code" | "done">("intro");
  const [i, setI] = useState(0);
  const [spot, setSpot] = useState<SpotResult[]>([]);
  const [work, setWork] = useState<{ id: string; result: WorkspaceResult }[]>([]);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const completed = useRef(false);
  useActiveTime(stage === "spot" || stage === "code");

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const remaining = deadline ? deadline - now : minutes * 60000;
  const timeUp = deadline !== null && remaining <= 0;

  function finish(spotRes: SpotResult[], workRes: { id: string; result: WorkspaceResult }[]) {
    if (completed.current) return;
    completed.current = true;
    setStage("done");
    const problems: ProblemOutcome[] = problemIds.map((id) => {
      const w = workRes.find((x) => x.id === id)?.result;
      return { id, solved: !!w?.solved, passed: w?.testsPassed ?? 0, total: w?.testsTotal || problemById[id].tests.length };
    });
    const spotOut: SpotOutcome[] = spotIds.map((id) => {
      const s = spotRes.find((x) => x.itemId === id);
      return { patternCorrect: !!s && s.chosen === s.pattern, clueCorrect: !!s && s.clueCorrect };
    });
    onComplete({ problems, spot: spotOut, spotRaw: spotRes, workspaces: workRes });
  }

  // Out of time during the reading section: skip straight to scoring.
  useEffect(() => {
    if (timeUp && stage === "spot") finish(spot, work);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp, stage]);

  if (stage === "intro") {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        <div className="space-y-3 text-[1.05rem] text-ink-2">{intro}</div>
        <ul className="list-disc space-y-1 pl-5 text-[1.05rem]">
          <li>
            {minutes} minutes total: {spotIds.length} read-and-plan questions, then {problemIds.length} coding problem{problemIds.length > 1 ? "s" : ""} in Python.
          </li>
          <li>No hints, no coach, and pasting is turned off.</li>
          <li>Tests are hidden: you'll see how many pass, not the inputs.</li>
          <li>None of these problems ever appear in practice.</li>
        </ul>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            setDeadline(Date.now() + minutes * 60000);
            setStage(spotIds.length ? "spot" : "code");
          }}
        >
          Start the clock
        </button>
      </div>
    );
  }

  if (stage === "done") return <p className="text-ink-2">Scoring...</p>;

  const header = (
    <div className="mb-5 flex items-center justify-between gap-4">
      <h1 className="text-lg font-bold">{title}</h1>
      <span className={`font-mono ${remaining < 120000 ? "text-wrong" : "text-ink-2"}`} aria-live="off">
        {clock(Math.max(0, remaining))} left
      </span>
    </div>
  );

  if (stage === "spot") {
    const item = spotById[spotIds[i]];
    return (
      <div className="mx-auto max-w-3xl">
        {header}
        <p className="mb-4 text-ink-2">Read it, don't code it: pick the approach, then the detail that tells you.</p>
        <SpotCard
          key={item.id}
          item={item}
          mode="test"
          index={i}
          total={spotIds.length}
          onDone={(r) => {
            const next = [...spot, r];
            setSpot(next);
            if (i + 1 < spotIds.length) setI(i + 1);
            else if (problemIds.length) {
              setI(0);
              setStage("code");
            } else finish(next, work);
          }}
        />
      </div>
    );
  }

  const problem = problemById[problemIds[i]];
  return (
    <div>
      {header}
      <p className="mb-4 text-sm text-ink-2">
        Problem {i + 1} of {problemIds.length}
      </p>
      <ProblemWorkspace
        key={problem.id}
        problem={problem}
        mode="locked"
        remainingMs={Math.max(0, remaining)}
        forceFinish={timeUp}
        onFinish={(r) => {
          const next = [...work, { id: problem.id, result: r }];
          setWork(next);
          if (i + 1 < problemIds.length && !timeUp) setI(i + 1);
          else finish(spot, next);
        }}
      />
    </div>
  );
}
