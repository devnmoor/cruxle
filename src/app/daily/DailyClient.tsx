"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { SpotCard, type SpotResult } from "@/components/SpotCard";
import { AppHeader } from "@/components/ui";
import { patternById, spotById } from "@/lib/bank";
import { dailyItems, dailyNumber, dailyStats, formatClock, resultCode, shareText, tile, DAILY_SIZE } from "@/lib/engine/daily";
import { dateKey } from "@/lib/engine/rng";
import { applySpotAnswer, type DailyResult } from "@/lib/engine/state";
import { updateLearner, useHydrated, useLearner } from "@/lib/store";

export function DailyClient() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const today = hydrated ? dateKey() : null;
  const played = today ? learner.daily[today] : undefined;

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-3xl px-5 pb-16 pt-8">
        {!today ? null : played ? <Results result={played} /> : <Game day={today} />}
      </main>
    </>
  );
}

function Game({ day }: { day: string }) {
  const items = useMemo(() => dailyItems(day), [day]);
  const [i, setI] = useState(0);
  const answers = useRef<SpotResult[]>([]);
  const started = useRef(Date.now());
  const [begun, setBegun] = useState(false);

  useEffect(() => {
    if (begun) started.current = Date.now();
  }, [begun]);

  if (!begun) {
    return (
      <section className="space-y-5">
        <h1 className="text-4xl font-extrabold tracking-tight">Daily Crux #{dailyNumber(day)}</h1>
        <p className="max-w-[56ch] text-[1.1rem] text-ink-2">
          Five problems you haven't seen, from five different topics. For each one, pick the approach and tap the detail that gave it away. No code, about two minutes. Everyone gets the same five today.
        </p>
        <div className="flex flex-wrap gap-x-6 gap-y-2 text-[0.95rem]">
          <span>{tile({ pattern: "heap", chosen: "heap", clueCorrect: true })} right approach and clue</span>
          <span>{tile({ pattern: "heap", chosen: "heap", clueCorrect: false })} right approach</span>
          <span>{tile({ pattern: "heap", chosen: "dp_1d", clueCorrect: false })} missed</span>
        </div>
        <button className="btn btn-primary" onClick={() => setBegun(true)} autoFocus>
          Play
        </button>
      </section>
    );
  }

  return (
    <SpotCard
      key={items[i].id}
      item={items[i]}
      index={i}
      total={items.length}
      nextLabel={i + 1 < items.length ? "Next" : "See results"}
      onDone={(r) => {
        answers.current.push(r);
        const at = new Date().toISOString();
        updateLearner((s) => applySpotAnswer(s, { ...r, pattern: items[i].pattern, at, context: "daily", timerOn: true }));
        if (i + 1 < items.length) {
          setI(i + 1);
          return;
        }
        const result: DailyResult = {
          date: day,
          number: dailyNumber(day),
          answers: answers.current.map((a) => ({ itemId: a.itemId, pattern: spotById[a.itemId].pattern, chosen: a.chosen, clueCorrect: a.clueCorrect })),
          ms: Date.now() - started.current,
        };
        updateLearner((s) => ({ ...s, daily: { ...s.daily, [day]: result } }));
      }}
    />
  );
}

function Results({ result }: { result: DailyResult }) {
  const learner = useLearner();
  const stats = dailyStats(learner.daily, result.date);
  const [copied, setCopied] = useState(false);
  const score = result.answers.filter((a) => a.chosen === a.pattern).length;
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? (typeof window !== "undefined" ? window.location.origin : "");
  // The ?r= code makes the link preview show this exact grid.
  const url = `${origin.replace(/^https?:\/\//, "")}/daily?r=${resultCode(result.number, result.answers, result.ms)}`;
  const text = shareText(result.date, result.answers, result.ms, url);
  const [left, setLeft] = useState("");

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const ms = next.getTime() - now.getTime();
      const h = Math.floor(ms / 3600000);
      const m = Math.floor((ms % 3600000) / 60000);
      setLeft(`${h}h ${String(m).padStart(2, "0")}m`);
    };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, []);

  async function share() {
    try {
      if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const max = Math.max(1, ...stats.distribution);
  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Daily Crux #{result.number}: {score}/{DAILY_SIZE}
        </h1>
        <p className="mt-1 text-ink-2">Finished in {formatClock(result.ms)}. A new set unlocks in {left}.</p>
      </div>

      <div className="sheet-plain px-5 py-4">
        <p className="text-3xl tracking-[0.15em]" aria-label="Your result grid">
          {result.answers.map(tile).join("")}
        </p>
        <ul className="mt-3 space-y-1 text-[0.95rem]">
          {result.answers.map((a, i) => (
            <li key={i}>
              <span className="font-semibold">{i + 1}.</span> {patternById[a.pattern].name}
              {a.chosen !== a.pattern && <span className="text-ink-2"> (you picked {patternById[a.chosen].name.toLowerCase()})</span>}
            </li>
          ))}
        </ul>
        <button className="btn btn-primary mt-4" onClick={share}>
          {copied ? "Copied" : "Share result"}
        </button>
      </div>

      <div className="grid gap-6 sm:grid-cols-[auto_1fr]">
        <dl className="grid grid-cols-3 gap-x-6 gap-y-1 sm:grid-cols-1">
          <div>
            <dt className="text-sm text-ink-2">Played</dt>
            <dd className="text-2xl font-extrabold">{stats.played}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-2">Streak</dt>
            <dd className="text-2xl font-extrabold">{stats.streak}</dd>
          </div>
          <div>
            <dt className="text-sm text-ink-2">Best streak</dt>
            <dd className="text-2xl font-extrabold">{stats.maxStreak}</dd>
          </div>
        </dl>
        <div>
          <p className="mb-2 font-semibold">Your scores</p>
          <ol className="space-y-1.5">
            {stats.distribution
              .map((n, s) => ({ n, s }))
              .reverse()
              .map(({ n, s }) => (
                <li key={s} className="flex items-center gap-2 text-sm">
                  <span className="w-8 font-mono">{s}/5</span>
                  <span className={`h-5 rounded-sm ${s === score ? "bg-cobalt" : "bg-ink-3"}`} style={{ width: `${Math.max(4, (n / max) * 100)}%` }} />
                  <span className="font-mono">{n}</span>
                </li>
              ))}
          </ol>
        </div>
      </div>

      <div className="rounded-lg bg-cobalt-wash px-5 py-4">
        <p className="text-lg font-bold">That was the first 2 minutes of a Cruxle session.</p>
        <p className="text-ink-2">
          The full 20 minutes adds a warm-up built from your own mistakes, one real problem with a coach that asks instead of tells, and a weekly report on where your thinking breaks.
        </p>
        <Link href={learner.program.baseline ? "/today" : "/start"} className="btn btn-primary mt-3">
          {learner.program.baseline ? "Go to today's session" : "Take the 30-minute baseline"}
        </Link>
      </div>
    </section>
  );
}
