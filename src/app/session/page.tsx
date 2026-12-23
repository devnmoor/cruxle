"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useCloseGlossary } from "@/components/Glossary";
import { QuestionClock } from "@/components/QuestionClock";
import { ProblemPlan } from "@/components/ProblemPlan";
import { ProblemWorkspace, type ApproachPlan, type WorkspaceResult } from "@/components/ProblemWorkspace";
import { SessionBar, type StageId } from "@/components/SessionBar";
import { DiagnosisUpsell, SessionLimit } from "@/components/Sprint";
import { ThinkingPath } from "@/components/ThinkingPath";
import { AppHeader, Pre } from "@/components/ui";
import { WarmupCard } from "@/components/WarmupCard";
import { ExplainDialog } from "@/components/explain/ExplainDialog";
import { MISTAKE_LABELS, MISTAKES, patternById, problemById, STEP_LABELS, type MistakeType } from "@/lib/bank";
import { coachDebrief, coachDiagnose } from "@/lib/coach/client";
import type { DebriefScore } from "@/lib/engine/debrief";
import { diagnose, type Diagnosis } from "@/lib/engine/diagnosis";
import { formatClock } from "@/lib/engine/daily";
import type { ClockRecord } from "@/lib/engine/clock";
import { currentStreak } from "@/lib/engine/guarantee";
import { codeKey } from "@/lib/engine/mistakes";
import { buildSessionPlan, scaffoldLevel, type ScaffoldLevel, type SessionPlan } from "@/lib/engine/planner";
import { dateKey } from "@/lib/engine/rng";
import {
  applyAttempt,
  applyDebrief,
  applyStepAnswer,
  stepAnswerFrom,
  markSessionDone,
  newId,
  pickPitfall,
  recentWarmups,
  resolveWarmup,
  schedulePathBlock,
  type AttemptRecord,
  type StepAnswer,
} from "@/lib/engine/state";
import { getLearner, updateLearner, useHydrated, useLearner } from "@/lib/store";
import { freeSessionsLeft } from "@/lib/access";
import { useAccess } from "@/lib/useAccess";
import { useActiveTime } from "@/lib/useActiveTime";

type Stage = StageId | "summary";

interface QuestionTime extends ClockRecord {
  problemId: string;
  kind: "warmup" | "think" | "problem";
}

export default function SessionPage() {
  return (
    <Suspense>
      <Session />
    </Suspense>
  );
}

function Session() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const mode = params.get("mode") === "busy" ? "busy" : "full";
  const [plan, setPlan] = useState<SessionPlan | null>(null);

  // Checked once, before the session is built: finishing the last free one never interrupts it.
  const access = useAccess();
  const limited = hydrated && !access.loading && !access.active && freeSessionsLeft(getLearner()) === 0;

  useEffect(() => {
    if (hydrated && !plan && !access.loading && !limited) setPlan(buildSessionPlan(getLearner(), new Date(), mode));
  }, [hydrated, plan, mode, access.loading, limited]);

  if (!plan && limited) {
    return (
      <>
        <AppHeader />
        <main className="mx-auto max-w-6xl px-5 py-10">
          <SessionLimit />
        </main>
      </>
    );
  }

  if (!plan) {
    return (
      <>
        <AppHeader />
        <main className="mx-auto max-w-6xl px-5 py-10 text-ink-2">Building today's session...</main>
      </>
    );
  }
  return <SessionFlow plan={plan} />;
}

function SessionFlow({ plan }: { plan: SessionPlan }) {
  const learner = useLearner();
  const stages: StageId[] = plan.mode === "busy" ? ["warmup", "think"] : ["warmup", "think", "problem", "debrief"];
  const first: Stage = plan.warmup.length ? "warmup" : "think";
  const [stage, setStage] = useState<Stage>(first);
  const [wi, setWi] = useState(0);
  const [qi, setQi] = useState(0);
  const stepAnswers = useRef<StepAnswer[]>([]);
  const [approach, setApproach] = useState<ApproachPlan | null>(null);
  // Fixed for the session, so the help level doesn't shift mid-problem.
  const [level] = useState<ScaffoldLevel>(() => (plan.problem ? scaffoldLevel(getLearner(), problemById[plan.problem.problemId].pattern) : 0));
  const [attempt, setAttempt] = useState<AttemptRecord | null>(null);
  const [diag, setDiag] = useState<Diagnosis & { explanation?: string } | null>(null);
  const [lastWork, setLastWork] = useState<WorkspaceResult | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [paused, setPaused] = useState(false);
  useActiveTime(stage !== "summary" && !paused);
  const readClock = useRef<() => ClockRecord>(() => ({ ms: 0, pausedMs: 0, pauses: 0, restarts: 0 }));
  const times = useRef<QuestionTime[]>([]);
  const logTime = (problemId: string, kind: QuestionTime["kind"]): ClockRecord => {
    const t = readClock.current();
    times.current.push({ problemId, kind, ...t });
    return t;
  };

  // Each new problem or stage starts at the top, not wherever the last one was scrolled to.
  const closeGlossary = useCloseGlossary();
  useEffect(() => {
    closeGlossary();
    window.scrollTo({ top: 0 });
  }, [stage, qi, approach, closeGlossary]);

  const done = stages.slice(0, Math.max(0, stages.indexOf(stage as StageId))) as StageId[];
  const timerOn = learner.settings.timer;

  function nextAfter(s: StageId) {
    const idx = stages.indexOf(s);
    if (idx + 1 < stages.length) setStage(stages[idx + 1]);
    else finishSession();
  }

  function finishSession() {
    updateLearner((s) => markSessionDone(s, dateKey(), plan.mode === "busy"));
    setStage("summary");
  }

  async function onProblemFinish(r: WorkspaceResult) {
    const p = problemById[plan.problem!.problemId];
    const time = logTime(p.id, "problem"); // before the coach is asked, so waiting isn't counted
    const finishedAt = Date.now();
    setFinishing(true);
    setLastWork(r);
    const coach =
      !r.solved && r.codeChanged
        ? await Promise.race([
            coachDiagnose({ problemId: p.id, code: r.code, plan: r.plan, approach: approach?.tool ?? null, results: r.resultsSummary }),
            new Promise<null>((res) => setTimeout(() => res(null), 8000)),
          ])
        : null;
    const d = diagnose({
      pattern: p.pattern,
      toolVerdict: r.toolVerdict,
      solved: r.solved,
      hintsUsed: r.hintsUsed,
      codeChanged: r.codeChanged,
      everRan: r.everRan,
      lastOutcomes: r.lastOutcomes,
      onlySyntaxErrors: r.onlySyntaxErrors,
      coach: coach ? { mistake: coach.mistake, confidence: coach.confidence } : null,
    });
    const now = new Date();
    const att: AttemptRecord = {
      id: newId("att", now),
      problemId: p.id,
      family: p.family,
      pattern: p.pattern,
      context: "session",
      startedAt: new Date(finishedAt - time.ms - time.pausedMs).toISOString(),
      endedAt: now.toISOString(),
      toolVerdict: r.toolVerdict,
      plan: r.plan,
      hintsUsed: r.hintsUsed,
      runs: r.runs,
      submissions: r.submissions,
      solved: r.solved,
      testsPassed: r.testsPassed,
      testsTotal: r.testsTotal,
      mistake: d.mistake,
      mistakeSource: d.source,
      reasons: d.reasons,
      timerOn,
      ms: time.ms,
      pausedMs: time.pausedMs,
      pauses: time.pauses,
      clockRestarts: time.restarts,
    };
    updateLearner((s) => applyAttempt(s, att, now));
    setAttempt(att);
    setDiag({ ...d, explanation: d.source === "coach" ? coach?.explanation : undefined });
    setFinishing(false);
    setStage("debrief");
  }

  return (
    <>
      <AppHeader right={<span className="font-mono">{plan.mode === "busy" ? "Busy day: 10 min" : "20 min"}</span>} />
      <main className="mx-auto max-w-6xl px-5 pb-16 pt-5">
        {stage !== "summary" && (
          <div className="mb-7">
            <SessionBar active={stage as StageId} done={done} stages={stages} />
          </div>
        )}

        {stage === "warmup" && plan.warmup[wi] && (
          <section className="mx-auto max-w-3xl" aria-label="Warm-up">
            {/* With nothing missed yet, the warm-up is a general one, so don't claim otherwise. */}
            <h1 className="mb-1 text-2xl font-extrabold tracking-tight">{plan.warmup[0].id.startsWith("auto-") ? "Warm up" : "Fix yesterday"}</h1>
            <p className="mb-5 text-ink-2">{plan.warmup[0].id.startsWith("auto-") ? "One quick question. After today, warm-ups come from your own mistakes." : "Built from your own recent mistakes."}</p>
            <QuestionClock key={plan.warmup[wi].id} kind="warmup" onPause={setPaused} onRecord={(read) => (readClock.current = read)}>
              <WarmupCard
                item={plan.warmup[wi]}
              onDone={(correct, pick) => {
                logTime(plan.warmup[wi].id, "warmup");
                updateLearner((s) => resolveWarmup(s, plan.warmup[wi], correct, new Date(), pick));
                if (wi + 1 < plan.warmup.length) setWi(wi + 1);
                else nextAfter("warmup");
              }}
              />
            </QuestionClock>
          </section>
        )}

        {stage === "think" && plan.quick[qi] && (
          <QuestionClock key={plan.quick[qi]} kind="think" onPause={setPaused} onRecord={(read) => (readClock.current = read)}>
            <section className="mx-auto max-w-3xl" aria-label="Think it through">
              <ThinkingPath
                key={plan.quick[qi]}
                id={plan.quick[qi]}
                statement={problemById[plan.quick[qi]].statement}
                steps={problemById[plan.quick[qi]].path!.steps}
                doneLabel={qi + 1 < plan.quick.length ? "Next problem" : "Done"}
                header={
                  <div>
                    <h1 className="text-2xl font-extrabold tracking-tight">
                      Think it through <span className="font-normal text-ink-2">{qi + 1} of {plan.quick.length}</span>
                    </h1>
                    <p className="text-ink-2">No code. Reason it out the way you would out loud in an interview: brute force, budget, bottleneck, then the tool. Tap any underlined term for a definition.</p>
                  </div>
                }
                onStep={(a) => {
                  const ans = stepAnswerFrom(problemById[plan.quick[qi]], a, "session", timerOn);
                  stepAnswers.current.push(ans);
                  updateLearner((s) => applyStepAnswer(s, ans));
                }}
                onDone={() => {
                  logTime(plan.quick[qi], "think");
                  if (qi + 1 < plan.quick.length) setQi(qi + 1);
                  else {
                    updateLearner((s) => schedulePathBlock(s, stepAnswers.current.filter((x) => plan.quick.includes(x.problemId)), new Date()));
                    nextAfter("think");
                  }
                }}
              />
            </section>
          </QuestionClock>
        )}

        {stage === "think" && plan.quick.length === 0 && (
          <section className="mx-auto max-w-2xl">
            <p className="text-lg">No thinking paths left to show today.</p>
            <button className="btn btn-primary mt-4" onClick={() => nextAfter("think")}>
              Continue
            </button>
          </section>
        )}

        {stage === "problem" && plan.problem && (
          <QuestionClock key={plan.problem.problemId} kind="problem" onPause={setPaused} onRecord={(read) => (readClock.current = read)}>
            <section aria-label="One real problem">
              {!approach && <p className="mx-auto mb-4 max-w-3xl text-ink-2">{plan.problem.why}</p>}
              {finishing ? (
                <p className="text-ink-2">Looking at where your thinking went...</p>
              ) : !approach ? (
                <ProblemPlan
                  problem={problemById[plan.problem.problemId]}
                  level={level}
                  onReady={(ap, answers) => {
                    const p = problemById[plan.problem!.problemId];
                    const logged = answers.map((a) => stepAnswerFrom(p, a, "session", timerOn));
                    stepAnswers.current.push(...logged);
                    updateLearner((s) => logged.reduce(applyStepAnswer, s));
                    setApproach(ap);
                  }}
                />
              ) : (
                <ProblemWorkspace problem={problemById[plan.problem.problemId]} mode="practice" approach={approach} onFinish={onProblemFinish} />
              )}
            </section>
          </QuestionClock>
        )}

        {stage === "problem" && !plan.problem && (
          <section className="mx-auto max-w-2xl">
            <p className="text-lg">You've worked through every practice problem in the current bank. New problems are added regularly; today, finish with the debrief-free session.</p>
            <button className="btn btn-primary mt-4" onClick={finishSession}>
              Finish today
            </button>
          </section>
        )}

        {stage === "debrief" && attempt && diag && (
          <Debrief attempt={attempt} diagnosis={diag} work={lastWork} onDone={finishSession} />
        )}

        {stage === "summary" && <Summary plan={plan} answers={stepAnswers.current} attempt={attempt} times={times.current} />}
      </main>
    </>
  );
}

function Debrief({
  attempt,
  diagnosis,
  work,
  onDone,
}: {
  attempt: AttemptRecord;
  diagnosis: Diagnosis & { explanation?: string };
  work: WorkspaceResult | null;
  onDone: () => void;
}) {
  const p = problemById[attempt.problemId];
  const [insight, setInsight] = useState("");
  const [score, setScore] = useState<(DebriefScore & { source: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [mistake, setMistake] = useState<MistakeType | null>(diagnosis.mistake);
  const [corrected, setCorrected] = useState(false);

  async function submit() {
    setBusy(true);
    const r = await coachDebrief(p.id, insight);
    updateLearner((s) => applyDebrief(s, attempt.id, insight, r.score, new Date()));
    setScore(r);
    setBusy(false);
  }

  function correct(m: MistakeType | null) {
    setMistake(m);
    setCorrected(true);
    updateLearner((s) => {
      const attempts = s.attempts.map((a) => (a.id === attempt.id ? { ...a, mistake: m, mistakeSource: "self" as const } : a));
      let warmups = s.warmups.filter((w) => w.id !== `w-${attempt.id}`);
      const taken = recentWarmups(s, new Date());
      warmups.forEach((w) => taken.add(w.refId));
      const pf = m ? pickPitfall(attempt.problemId, m, taken) : null;
      if (pf) warmups = [...warmups, { id: `w-${attempt.id}`, kind: "pitfall", refId: pf.id, reason: `From ${p.title}: ${m!.replace("_", " ")}`, createdAt: new Date().toISOString(), tries: 0 }];
      return { ...s, attempts, warmups };
    });
  }

  return (
    <section className="mx-auto max-w-3xl space-y-8" aria-label="Debrief">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{attempt.solved ? "Solved." : "Not this time."} Name the insight.</h1>
        <p className="text-ink-2">One sentence. Saying the trick in your own words is what makes it transfer to problems you haven't seen.</p>
      </div>

      <div>
        <label htmlFor="insight" className="mb-2 block text-lg font-bold">
          The trick was...
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="insight"
            value={insight}
            onChange={(e) => setInsight(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && insight.trim() && !score && submit()}
            disabled={!!score}
            placeholder="because the list is sorted, ..."
            className="min-w-0 flex-1 rounded-md border border-rule bg-white px-3 py-2.5 text-[1.05rem] focus:border-cobalt focus:outline-none"
          />
          {!score && (
            <button className="btn btn-primary" onClick={submit} disabled={busy || insight.trim().length < 3}>
              {busy ? "Checking" : "Compare"}
            </button>
          )}
        </div>
        {score && (
          <div className="mt-4 space-y-3">
            <p className={`rounded-lg px-4 py-3 ${score.verdict === "nailed" ? "bg-right-wash" : score.verdict === "close" ? "bg-amber-wash" : "bg-wrong-wash"}`}>
              <strong>{score.verdict === "nailed" ? "Nailed it." : score.verdict === "close" ? "Close." : "Different idea."}</strong> {score.feedback}
            </p>
            <div className="sheet-plain px-4 py-3">
              <p className="text-sm font-semibold text-ink-2">The crux</p>
              <p className="mt-1 text-[1.05rem]">{p.crux}</p>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-bold">Where it broke</h2>
        {mistake ? (
          <div className="rounded-lg border border-rule bg-white px-4 py-3">
            <p className="font-bold">{MISTAKE_LABELS[mistake].label}</p>
            <p className="text-ink-2">{diagnosis.explanation ?? diagnosis.reasons[0]}</p>
            <p className="mt-2">{MISTAKE_LABELS[mistake].advice}</p>
          </div>
        ) : (
          <p className="text-ink-2">{attempt.hintsUsed > 1 ? `No mistake to log; you used ${attempt.hintsUsed} hints, so this family comes back sooner.` : "Nothing broke. This problem's family comes back later as a sibling to make sure it sticks."}</p>
        )}
        {mistake && !attempt.solved && <DiagnosisUpsell />}
        <details className="text-[0.95rem]" open={corrected ? false : undefined}>
          <summary className="cursor-pointer font-semibold text-cobalt">{corrected ? "Tagged. Change it again" : "Not right? Tag it yourself"}</summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {MISTAKES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => correct(m)}
                className={`rounded-full border-[1.5px] px-3 py-1.5 text-sm font-semibold ${mistake === m ? "border-cobalt bg-cobalt-wash" : "border-rule bg-white hover:border-ink-2"}`}
              >
                {MISTAKE_LABELS[m].short}
              </button>
            ))}
            {attempt.solved && (
              <button type="button" onClick={() => correct(null)} className="rounded-full border-[1.5px] border-rule bg-white px-3 py-1.5 text-sm font-semibold hover:border-ink-2">
                No mistake
              </button>
            )}
          </div>
        </details>
        {!attempt.solved && work && p.solution && (
          <details>
            <summary className="cursor-pointer font-semibold text-cobalt">See a reference solution</summary>
            <div className="mt-2">
              <Pre>{p.solution}</Pre>
            </div>
          </details>
        )}
        {!attempt.solved && (
          <div className="rounded-lg bg-cobalt-wash px-4 py-3">
            <p className="font-semibold">This one is in your mistake log.</p>
            <p className="text-[0.95rem] text-ink-2">See it solved one step at a time, with every computation, or as a short video. You can save it to your notebook.</p>
            <ExplainDialog qkey={codeKey(p.id)} label="Explain it step by step" />
          </div>
        )}
      </div>

      <button className="btn btn-primary" onClick={onDone} disabled={!score}>
        Finish today
      </button>
    </section>
  );
}

function Summary({ plan, answers, attempt, times }: { plan: SessionPlan; answers: StepAnswer[]; attempt: AttemptRecord | null; times: QuestionTime[] }) {
  const learner = useLearner();
  const today = dateKey();
  const minutes = Math.floor((learner.days[today]?.activeMs ?? 0) / 60000);
  const streak = currentStreak(learner, today);
  const firstTry = answers.filter((a) => a.tries === 1).length;
  const missedTools = useMemo(() => [...new Set(answers.filter((a) => a.step === "tool" && a.tries > 1).map((a) => a.pattern))], [answers]);
  const weakStep = useMemo(() => {
    const misses = (["brute", "budget", "bottleneck"] as const).map((k) => ({ k, n: answers.filter((a) => a.step === k && a.tries > 1).length }));
    return misses.sort((a, b) => b.n - a.n)[0];
  }, [answers]);
  const missedToday = answers.filter((a) => a.tries > 1).length + (attempt && !attempt.solved ? 1 : 0);
  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">Done for today.</h1>
      <dl className="grid grid-cols-3 gap-3">
        <div className="sheet-plain px-4 py-3">
          <dt className="text-sm text-ink-2">Streak</dt>
          <dd className="text-2xl font-extrabold">{streak} day{streak === 1 ? "" : "s"}</dd>
        </div>
        <div className="sheet-plain px-4 py-3">
          <dt className="text-sm text-ink-2">Active today</dt>
          <dd className="text-2xl font-extrabold">{minutes} min</dd>
        </div>
        <div className="sheet-plain px-4 py-3">
          <dt className="text-sm text-ink-2">Steps right first try</dt>
          <dd className="text-2xl font-extrabold">
            {firstTry}/{answers.length}
          </dd>
        </div>
      </dl>
      {times.length > 0 && (
        <div>
          <h2 className="font-bold">Time to answer</h2>
          <p className="text-sm text-ink-2">Reading explanations isn't counted.</p>
          <ul className="mt-1 text-[1.05rem]">
            {times.map((t) => (
              <li key={`${t.kind}-${t.problemId}`} className="flex justify-between gap-4 border-b border-grid py-1.5">
                <span>
                  {t.kind === "warmup" ? "Warm-up" : problemById[t.problemId].title} {t.kind !== "warmup" && <span className="text-ink-2">{t.kind === "think" ? "(reasoning)" : "(planning and coding)"}</span>}
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <span className="font-mono">{formatClock(t.ms)}</span>
                  {t.pausedMs >= 1000 && <span className="block text-sm text-ink-2">paused {formatClock(t.pausedMs)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ul className="list-disc space-y-1 pl-5 text-[1.05rem]">
        {weakStep && weakStep.n > 0 && <li>The step that cost you most today: {STEP_LABELS[weakStep.k].label.toLowerCase()}. {STEP_LABELS[weakStep.k].habit}.</li>}
        {missedTools.length > 0 && <li>Tomorrow brings back {missedTools.map((p) => patternById[p].name.toLowerCase()).join(", ")} in a new problem.</li>}
        {attempt?.mistake && <li>Your "{MISTAKE_LABELS[attempt.mistake].short.toLowerCase()}" mistake comes back as tomorrow's warm-up.</li>}
        {attempt && <li>{problemById[attempt.problemId].title} returns as a sibling problem when it's due for review.</li>}
        {plan.mode === "busy" && <li>Busy-day sessions keep your streak. One a week counts as a full program day.</li>}
      </ul>
      {missedToday > 0 && (
        <div className="rounded-lg bg-cobalt-wash px-5 py-4">
          <p className="font-bold">
            {missedToday} question{missedToday === 1 ? "" : "s"} you missed today {missedToday === 1 ? "is" : "are"} in your mistake log.
          </p>
          <p className="text-ink-2">Each one has a step-by-step explanation and a short video. Save the ones worth keeping to your notebook.</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <Link href="/mistakes" className="btn btn-primary">
              Review your mistakes
            </Link>
            <Link href="/report" className="btn btn-quiet">
              This week's report
            </Link>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Link href="/progress" className={missedToday > 0 ? "btn btn-quiet" : "btn btn-primary"}>
          See your progress
        </Link>
        <Link href="/daily" className="btn btn-quiet">
          Play today's Daily Crux
        </Link>
      </div>
    </section>
  );
}
