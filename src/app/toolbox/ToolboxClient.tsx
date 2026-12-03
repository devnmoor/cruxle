"use client";
/**
 * Every term Cruxle links, in one place: what it is, when to reach for it, and
 * what it costs. Plus the budget table behind every "budget" step.
 */
import { useEffect, useMemo, useState } from "react";
import { bank, type GlossaryTerm } from "@/lib/bank";

const GROUP_ORDER = ["Running time", "Data structures", "Techniques", "Vocabulary"];
const GROUP_NOTE: Record<string, string> = {
  "Running time": "How the work grows with the input. This is what the budget step asks about.",
  "Data structures": "Where you keep things so the next question is cheap to answer.",
  Techniques: "Ways to avoid the wasted work in the brute force.",
  Vocabulary: "Words in problem statements that change what's allowed.",
};

// From the same rule the budget steps use: about 100 million simple steps per second.
const BUDGET_ROWS = [
  { n: "up to about 460", fits: "O(n³)", e: "three nested loops" },
  { n: "up to 10,000", fits: "O(n²)", e: "a loop inside a loop" },
  { n: "up to about 4 million", fits: "O(n log n)", e: "a sort, or a binary search per item" },
  { n: "more than that", fits: "O(n) or better", e: "one pass, maybe with a hash map" },
];

function matches(t: GlossaryTerm, q: string) {
  if (!q) return true;
  const hay = `${t.term} ${t.aliases.join(" ")} ${t.short} ${t.when}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

export function ToolboxClient() {
  const [q, setQ] = useState("");
  const [flash, setFlash] = useState<string | null>(null);

  // Opened from a definition's "Open in the toolbox" link: highlight that entry.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (!id) return;
    setFlash(id);
    document.getElementById(id)?.scrollIntoView({ block: "center" });
    const t = setTimeout(() => setFlash(null), 2400);
    return () => clearTimeout(t);
  }, []);

  const groups = useMemo(
    () =>
      GROUP_ORDER.map((g) => ({ g, terms: bank.glossary.filter((t) => t.group === g && matches(t, q.trim())) })).filter((x) => x.terms.length > 0),
    [q],
  );

  return (
    <div className="space-y-10">
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-end">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Toolbox</h1>
          <p className="mt-2 max-w-[52ch] text-[1.05rem] text-ink-2">
            Every term Cruxle uses, in plain words: what it is, when to reach for it, and what it costs. In a problem, tap any underlined term to see its entry without losing
            your place.
          </p>
        </div>
        <div>
          <label htmlFor="toolbox-search" className="mb-1 block text-sm font-semibold">
            Find a term
          </label>
          <input
            id="toolbox-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="heap, sorted, O(n log n)..."
            className="w-full rounded-md border border-rule bg-white px-3 py-2.5 text-[1rem] focus:border-cobalt focus:outline-none"
          />
        </div>
      </div>

      {!q && (
        <section aria-labelledby="budget-table" className="sheet-plain px-5 py-5">
          <h2 id="budget-table" className="text-xl font-extrabold tracking-tight">
            The budget table
          </h2>
          <p className="mt-1 max-w-[64ch] text-ink-2">
            A computer does about 100 million simple steps a second. Read the input limit, find its row, and you know how fast your approach has to be before you write a line.
          </p>
          <table className="mt-4 w-full max-w-2xl text-left">
            <thead>
              <tr className="border-b border-rule text-sm text-ink-2">
                <th className="py-2 pr-4 font-semibold">Input size n</th>
                <th className="py-2 pr-4 font-semibold">Slowest that fits</th>
                <th className="py-2 font-semibold">Usually looks like</th>
              </tr>
            </thead>
            <tbody>
              {BUDGET_ROWS.map((r) => (
                <tr key={r.fits} className="border-b border-grid">
                  <td className="py-2 pr-4">{r.n}</td>
                  <td className="py-2 pr-4 font-mono font-semibold">{r.fits}</td>
                  <td className="py-2 text-ink-2">{r.e}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {groups.length === 0 && <p className="text-ink-2">No term matches "{q}". Try a shorter word.</p>}

      {groups.map(({ g, terms }) => (
        <section key={g} aria-labelledby={`g-${g}`}>
          <h2 id={`g-${g}`} className="text-2xl font-extrabold tracking-tight">
            {g}
          </h2>
          <p className="text-ink-2">{GROUP_NOTE[g]}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {terms.map((t) => (
              <article
                key={t.id}
                id={t.id}
                className={`scroll-mt-24 rounded-md border bg-white px-4 py-4 transition-colors duration-700 ${flash === t.id ? "border-cobalt bg-cobalt-wash" : "border-rule"}`}
              >
                <h3 className="text-lg font-bold leading-snug">{t.term}</h3>
                <p className="mt-1">{t.short}</p>
                <p className="mt-2 text-[0.95rem] text-ink-2">
                  <strong className="text-ink">When to use it:</strong> {t.when}
                </p>
                {t.cost && <p className="mt-1 text-sm text-ink-2">Cost: {t.cost}</p>}
                {t.example && <pre className="mt-3 overflow-x-auto rounded-md bg-[#eef1f6] px-3 py-2.5 font-mono text-[0.82rem] leading-relaxed">{t.example}</pre>}
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
