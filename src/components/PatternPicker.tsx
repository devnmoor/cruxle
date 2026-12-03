"use client";
import { bank, type PatternId } from "@/lib/bank";

export function PatternPicker({
  value,
  onChange,
  disabled,
  correct,
  compact = false,
}: {
  value: PatternId | null;
  onChange: (p: PatternId) => void;
  disabled?: boolean;
  correct?: PatternId | null; // when revealed
  compact?: boolean;
}) {
  return (
    <div role="radiogroup" aria-label="Approach" className={`grid gap-2 ${compact ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 md:grid-cols-4"}`}>
      {bank.patterns.map((p) => {
        const chosen = value === p.id;
        const isCorrect = correct === p.id;
        const revealed = correct != null;
        let cls = "border-rule bg-white text-ink hover:border-ink-2";
        if (revealed && isCorrect) cls = "border-right bg-right-wash text-ink";
        else if (revealed && chosen) cls = "border-wrong bg-wrong-wash text-ink";
        else if (chosen) cls = "border-cobalt bg-cobalt-wash text-ink";
        else if (revealed) cls = "border-rule bg-white text-ink-3";
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={chosen}
            disabled={disabled}
            onClick={() => onChange(p.id)}
            className={`flex items-center gap-2 rounded-lg border-[1.5px] px-3 py-2.5 text-left text-[0.95rem] font-semibold transition-colors disabled:cursor-default ${cls}`}
          >
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="leading-tight">{p.name}</span>
          </button>
        );
      })}
    </div>
  );
}
