/**
 * The Daily Crux: a free, 2-minute, shareable game. Everyone in the world gets
 * the same 5 unlabeled problems today; for each, pick the approach and the clue.
 * It's the top of the funnel, the habit hook, and the thing people share.
 */
import { practiceSpot, type PatternId, type SpotItem } from "@/lib/bank";
import { daysBetween, seededShuffle } from "./rng";

export const DAILY_EPOCH = "2026-12-01";
export const DAILY_SIZE = 5;

export function dailyNumber(day: string): number {
  return daysBetween(DAILY_EPOCH, day) + 1;
}

/** Five items with five different patterns, the same for everyone on a given date. */
export function dailyItems(day: string): SpotItem[] {
  const order = seededShuffle(practiceSpot, `cruxle-daily-${day}`);
  const out: SpotItem[] = [];
  const used = new Set<PatternId>();
  for (const item of order) {
    if (used.has(item.pattern)) continue;
    out.push(item);
    used.add(item.pattern);
    if (out.length === DAILY_SIZE) break;
  }
  return out;
}

export interface DailyAnswer {
  pattern: PatternId;
  chosen: PatternId;
  clueCorrect: boolean;
}

export function tile(a: DailyAnswer): string {
  if (a.chosen !== a.pattern) return "⬛";
  return a.clueCorrect ? "🟩" : "🟨";
}

export function formatClock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function shareText(day: string, answers: DailyAnswer[], ms: number, url: string): string {
  const score = answers.filter((a) => a.chosen === a.pattern).length;
  return `Cruxle #${dailyNumber(day)} · ${score}/${answers.length} · ${formatClock(ms)}\n${answers.map(tile).join("")}\n${url}`;
}

export interface DailyStats {
  played: number;
  streak: number;
  maxStreak: number;
  perfect: number;
  distribution: number[]; // index = score 0..5
}

export function dailyStats(results: Record<string, { answers: DailyAnswer[] }>, today: string): DailyStats {
  const days = Object.keys(results).sort();
  const distribution = new Array(DAILY_SIZE + 1).fill(0);
  let perfect = 0;
  for (const d of days) {
    const s = results[d].answers.filter((a) => a.chosen === a.pattern).length;
    distribution[s]++;
    if (s === DAILY_SIZE) perfect++;
  }
  // Streaks count consecutive days played.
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
 * Compact, URL-safe result code for share links, e.g. "42-GGYBG-98":
 * puzzle number, one letter per tile (G right + clue, Y right approach, B missed), seconds.
 * Link previews render it as an image of the grid.
 */
export function resultCode(number: number, answers: DailyAnswer[], ms: number): string {
  const tiles = answers.map((a) => (a.chosen !== a.pattern ? "B" : a.clueCorrect ? "G" : "Y")).join("");
  return `${number}-${tiles}-${Math.max(0, Math.round(ms / 1000))}`;
}

export function parseResultCode(code: unknown): { number: number; tiles: ("G" | "Y" | "B")[]; seconds: number } | null {
  if (typeof code !== "string") return null;
  const m = /^(\d{1,5})-([GYB]{1,5})-(\d{1,5})$/.exec(code);
  if (!m) return null;
  return { number: Number(m[1]), tiles: m[2].split("") as ("G" | "Y" | "B")[], seconds: Number(m[3]) };
}
