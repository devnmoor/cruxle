/**
 * Spaced review with FSRS (the open-source scheduler built into Anki).
 * Instead of flashcards, Cruxle schedules:
 *   family:<family>   - a problem family you attempted; it returns as a *sibling*
 *   reason:<pattern>  - picking a fitting approach in thinking paths
 * Short-term (minute-level) learning steps are off: Cruxle practices once a day.
 */
import { createEmptyCard, fsrs, Rating, TypeConvert, type Card, type Grade } from "ts-fsrs";

export type SerializedCard = Record<string, unknown>;

const scheduler = fsrs({ enable_fuzz: false, enable_short_term: false, request_retention: 0.9 });

export { Rating };

export function serialize(card: Card): SerializedCard {
  return JSON.parse(JSON.stringify(card));
}

export function deserialize(raw: SerializedCard): Card {
  return TypeConvert.card(raw as unknown as Card);
}

export function review(cards: Record<string, SerializedCard>, key: string, grade: Grade, now: Date): Record<string, SerializedCard> {
  const card = cards[key] ? deserialize(cards[key]) : createEmptyCard(now);
  const next = scheduler.next(card, now, grade).card;
  return { ...cards, [key]: serialize(next) };
}

export function dueDate(raw: SerializedCard): Date {
  return deserialize(raw).due;
}

/** Keys due at or before `now`, most overdue first. */
export function dueKeys(cards: Record<string, SerializedCard>, now: Date, prefix?: string): string[] {
  return Object.entries(cards)
    .filter(([k]) => !prefix || k.startsWith(prefix))
    .map(([k, c]) => [k, dueDate(c).getTime()] as const)
    .filter(([, t]) => t <= now.getTime())
    .sort((a, b) => a[1] - b[1])
    .map(([k]) => k);
}

export function retrievability(raw: SerializedCard, now: Date): number {
  return scheduler.retrievability(deserialize(raw), now);
}

/** Grade for a coding attempt. */
export function gradeAttempt(solved: boolean, hintsUsed: number): Grade {
  if (!solved) return Rating.Again;
  if (hintsUsed >= 2) return Rating.Hard;
  if (hintsUsed === 1) return Rating.Good;
  return Rating.Good;
}

/** Grade for one pattern's reasoning steps within a session. */
export function gradeBlock(correct: number, total: number): Grade {
  if (total === 0) return Rating.Good;
  const acc = correct / total;
  if (acc === 1) return Rating.Good;
  if (acc >= 0.5) return Rating.Hard;
  return Rating.Again;
}
