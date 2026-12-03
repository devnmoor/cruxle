/**
 * Active-minute accounting. Practice time only counts while the tab is visible
 * and the learner has interacted (typed, clicked, scrolled) in the last minute,
 * so leaving the app open doesn't earn guarantee minutes.
 */
export const IDLE_AFTER_MS = 60_000;
export const MAX_TICK_MS = 15_000;

export function activeDelta(now: number, lastTick: number, lastInteraction: number, visible: boolean): number {
  if (!visible) return 0;
  if (now - lastInteraction > IDLE_AFTER_MS) return 0;
  return Math.max(0, Math.min(now - lastTick, MAX_TICK_MS));
}
