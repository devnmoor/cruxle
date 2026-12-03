/**
 * The Daily Crux: a free, 2-minute, shareable game. Everyone in the world gets
 * the same problem today and walks its thinking path: brute force, budget,
 * bottleneck, tool. Each step can be retried; the tile shows how many tries it took.
 * It's the top of the funnel, the habit hook, and the thing people share.
 */
import { practiceProblems, type Problem, type StepKind } from "@/lib/bank";
import { daysBetween, seededShuffle } from "./rng";

export const DAILY_EPOCH = "2026-12-01";
export const DAILY_SIZE = 4;

export function dailyNumber(day: string): number {
  return daysBetween(DAILY_EPOCH, day) + 1;
}

/** Cycles through every practice problem in a shuffled order before repeating any. */
export function dailyProblem(day: string): Problem {
  const k = Math.max(0, dailyNumber(day) - 1);
  const cycle = Math.floor(k / practiceProblems.length);
  const order = seededShuffle(practiceProblems, `cruxle-daily-cycle-${cycle}`);
  return order[k % practiceProblems.length];
}

export interface DailyAnswer {
  step: StepKind;
  tries: number;
}

export function tile(a: { tries: number }): string {
  if (a.tries <= 1) return "🟩";
  if (a.tries === 2) return "🟨";
  return "⬛";
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function dailyScore(answers: { tries: number }[]): number {
  return answers.filter((a) => a.tries <= 1).length;
}

export function shareText(day: string, answers: { tries: number }[], ms: number, url: string): string {
  return `Cruxle #${dailyNumber(day)} · ${dailyScore(answers)}/${answers.length} · ${formatClock(ms)}\n${answers.map(tile).join("")}\n${url}`;
}

export interface DailyStats {
  played: number;
  streak: number;
  maxStreak: number;
  perfect: number;
  distribution: number[]; // index = first-try steps, 0..DAILY_SIZE
}

export function dailyStats(results: Record<string, { answers: { tries: number }[] }>, today: string): DailyStats {
  const days = Object.keys(results).sort();
  const distribution = new Array(DAILY_SIZE + 1).fill(0);
  let perfect = 0;
  for (const d of days) {
    const s = Math.min(DAILY_SIZE, dailyScore(results[d].answers));
    distribution[s]++;
    if (s === DAILY_SIZE) perfect++;
  }
  let maxStreak = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    maxStreak = Math.max(maxStreak, run);
    prev = d;
  }
  let streak = 0;
  if (prev && daysBetween(prev, today) <= 1) streak = run;
  return { played: days.length, streak, maxStreak, perfect, distribution };
}

/**
 * Compact, URL-safe result code for share links, e.g. "42-GGYG-98": puzzle number,
 * one letter per step (G first try, Y second try, B more), seconds. Link previews
 * render it as an image of the grid.
 */
export function resultCode(number: number, answers: { tries: number }[], ms: number): string {
  const tiles = answers.map((a) => (a.tries <= 1 ? "G" : a.tries === 2 ? "Y" : "B")).join("");
  return `${number}-${tiles}-${Math.max(0, Math.round(ms / 1000))}`;
}

export function parseResultCode(code: unknown): { number: number; tiles: ("G" | "Y" | "B")[]; seconds: number } | null {
  if (typeof code !== "string") return null;
  const m = /^(\d{1,5})-([GYB]{1,5})-(\d{1,5})$/.exec(code);
  if (!m) return null;
  return { number: Number(m[1]), tiles: m[2].split("") as ("G" | "Y" | "B")[], seconds: Number(m[3]) };
}
