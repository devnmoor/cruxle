"use client";
/**
 * Baseline / final test, served and graded by the server. The browser gets the
 * problems only when the clock starts, never sees answers, and receives a signed
 * receipt with the score.
 */
import { useRef, useState } from "react";
import { dateKey } from "@/lib/engine/rng";
import type { AssessmentResult } from "@/lib/engine/state";
import { AssessmentRunner, type AssessmentContent, type AssessmentRaw } from "./AssessmentRunner";
import type { RemoteCheck } from "./ProblemWorkspace";

interface Started extends AssessmentContent {
  token: string;
  form: "A" | "B";
}

async function post<T>(path: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, error: data.error ?? `The server answered ${res.status}.` };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, error: "Couldn't reach the server. Check your connection and try again." };
  }
}

export function ServerTest({
  form,
  title,
  intro,
  onGraded,
}: {
  form: "A" | "B";
  title: string;
  intro: React.ReactNode;
  onGraded: (result: AssessmentResult, raw: AssessmentRaw) => void;
}) {
  const [content, setContent] = useState<Started | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [grading, setGrading] = useState(false);
  const raw = useRef<AssessmentRaw | null>(null);

  async function start() {
    setError(null);
    const r = await post<Started & { spot: { id: string; statement: string; phrases: string[] }[] }>("/api/assessment/start", { form });
    if (!r.ok) {
      setError(r.error);
      return false;
    }
    setContent(r.data);
    return true;
  }

  const check: RemoteCheck = async (problemId, results) => {
    const r = await post<{ results: { id: number; passed: boolean }[] }>("/api/assessment/check", {
      token: content!.token,
      problemId,
      results: results.map((x) => ({ id: x.id, digest: x.digest })),
    });
    if (!r.ok) return { error: r.error };
    return Object.fromEntries(r.data.results.map((x) => [x.id, x.passed]));
  };

  async function grade(o: AssessmentRaw) {
    raw.current = o;
    setGrading(true);
    setError(null);
    const r = await post<{ result: AssessmentResult }>("/api/assessment/grade", {
      token: content!.token,
      date: dateKey(),
      spot: o.spot.map((s) => ({ id: s.itemId, chosen: s.chosen, cluePicked: s.cluePicked })),
      problems: o.workspaces.map((w) => ({ id: w.id, results: w.result.digests })),
    });
    setGrading(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    onGraded(r.data.result, o);
  }

  if (raw.current && (grading || error)) {
    return (
      <section className="mx-auto max-w-2xl space-y-4">
        {grading ? (
          <p className="text-ink-2">Scoring your test...</p>
        ) : (
          <>
            <p className="rounded-md bg-wrong-wash px-4 py-3">{error}</p>
            <button className="btn btn-primary" onClick={() => grade(raw.current!)}>
              Try scoring again
            </button>
          </>
        )}
      </section>
    );
  }

  return (
    <>
      {error && <p className="mx-auto mb-4 max-w-2xl rounded-md bg-wrong-wash px-4 py-3">{error}</p>}
      <AssessmentRunner
        title={title}
        intro={intro}
        content={content}
        minutesHint={30}
        counts={{ spot: 12, problems: 3 }}
        onStart={start}
        remoteCheck={check}
        onComplete={grade}
      />
    </>
  );
}
