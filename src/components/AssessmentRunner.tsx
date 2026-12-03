"use client";
/**
 * Locked test mode for the Day 1 baseline, weekly check-ins and the week-6 final:
 * timed, no hints, no pasting, hidden tests. Read-and-plan items come first (the
 * budget and tool steps of a thinking path, one pick each, no feedback), then the
 * coding problems, all on one clock. Definitions stay available, without the
 * "when to use it" part that would give answers away.
 *
 * Content is passed in as objects. For the baseline and final it comes from the
 * server when the clock starts (no answers included), and `remoteCheck` asks the
 * server which tests passed; the caller grades the raw outcome.
 */
import { useEffect, useRef, useState } from "react";
import { useActiveTime } from "@/lib/useActiveTime";
import { ProblemWorkspace, type RemoteCheck, type WorkspaceProblem, type WorkspaceResult } from "./ProblemWorkspace";
import { GlossaryProvider } from "./Glossary";
import { ThinkingPath, type PathStepView } from "./ThinkingPath";
import { clock } from "./ui";

export interface ItemView {
  id: string;
  statement: string;
  steps: PathStepView[];
}

/** One pick (option index) per step, in step order. */
export interface ItemAnswer {
  id: string;
  picks: number[];
}

export interface AssessmentRaw {
  items: ItemAnswer[];
  workspaces: { id: string; result: WorkspaceResult }[];
}

export interface AssessmentContent {
  items: ItemView[];
  problems: WorkspaceProblem[];
  minutes: number;
}

export function AssessmentRunner(props: Parameters<typeof Runner>[0]) {
  return (
    <GlossaryProvider brief>
      <Runner {...props} />
    </GlossaryProvider>
  );
}

function Runner({
  title,
  intro,
  content,
  minutesHint,
  counts,
  onStart,
  remoteCheck,
  onComplete,
}: {
  title: string;
  intro: React.ReactNode;
  /** Null until loaded; for server tests it's loaded by onStart. */
  content: AssessmentContent | null;
  minutesHint: number;
  counts: { items: number; problems: number };
  /** Called when the learner starts the clock; resolve false to stay on the intro (it should show its own error). */
  onStart?: () => Promise<boolean>;
  remoteCheck?: RemoteCheck;
  onComplete: (raw: AssessmentRaw) => void;
}) {
  const [stage, setStage] = useState<"intro" | "think" | "code" | "done">("intro");
  const [starting, setStarting] = useState(false);
  const [i, setI] = useState(0);
  const [items, setItems] = useState<ItemAnswer[]>([]);
  const [work, setWork] = useState<{ id: string; result: WorkspaceResult }[]>([]);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const completed = useRef(false);
  useActiveTime(stage === "think" || stage === "code");

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const minutes = content?.minutes ?? minutesHint;
  const remaining = deadline ? deadline - now : minutes * 60000;
  const timeUp = deadline !== null && remaining <= 0;

  function finish(itemRes: ItemAnswer[], workRes: { id: string; result: WorkspaceResult }[]) {
    if (completed.current) return;
    completed.current = true;
    setStage("done");
    onComplete({ items: itemRes, workspaces: workRes });
  }

  // Out of time during the reading section: skip straight to scoring.
  useEffect(() => {
    if (timeUp && stage === "think") finish(items, work);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp, stage]);

  async function start() {
    setStarting(true);
    const ok = onStart ? await onStart() : true;
    setStarting(false);
    if (!ok) return;
    setDeadline(Date.now() + minutes * 60000);
    setStage(counts.items ? "think" : "code");
  }

  if (stage === "intro" || !content) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
        <div className="space-y-3 text-[1.05rem] text-ink-2">{intro}</div>
        <ul className="list-disc space-y-1 pl-5 text-[1.05rem]">
          <li>
            {minutes} minutes total: {counts.items} read-and-plan problems (no code: the running-time budget and an approach for each), then {counts.problems} coding problem
            {counts.problems > 1 ? "s" : ""} in Python.
          </li>
          <li>No hints, no coach, and pasting is turned off. Tapping a term still shows its definition.</li>
          <li>Tests are hidden: you'll see how many pass, not the inputs.</li>
          <li>None of these problems ever appear in practice.</li>
        </ul>
        <button type="button" className="btn btn-primary" onClick={start} disabled={starting}>
          {starting ? "Loading the test" : "Start the clock"}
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

  if (stage === "think") {
    const item = content.items[i];
    return (
      <div className="mx-auto max-w-3xl">
        {header}
        <ThinkingPath
          key={item.id}
          id={item.id}
          statement={item.statement}
          steps={item.steps}
          mode="test"
          header={
            <p className="text-ink-2">
              Read and plan, don't code. {i + 1} of {content.items.length}. One pick per question; no feedback until the end.
            </p>
          }
          onDone={(answers) => {
            const next = [...items, { id: item.id, picks: answers.map((a) => a.firstPick) }];
            setItems(next);
            if (i + 1 < content.items.length) setI(i + 1);
            else if (content.problems.length) {
              setI(0);
              setStage("code");
            } else finish(next, work);
          }}
        />
      </div>
    );
  }

  const problem = content.problems[i];
  return (
    <div>
      {header}
      <p className="mb-4 text-sm text-ink-2">
        Problem {i + 1} of {content.problems.length}
      </p>
      <ProblemWorkspace
        key={problem.id}
        problem={problem}
        mode="locked"
        remainingMs={Math.max(0, remaining)}
        forceFinish={timeUp}
        remoteCheck={remoteCheck}
        onFinish={(r) => {
          const next = [...work, { id: problem.id, result: r }];
          setWork(next);
          if (i + 1 < content.problems.length && !timeUp) setI(i + 1);
          else finish(items, next);
        }}
      />
    </div>
  );
}
