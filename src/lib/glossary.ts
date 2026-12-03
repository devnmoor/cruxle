/**
 * Finds glossary terms inside any text (problem statements, step prompts,
 * options) so they can be shown as tappable definitions. Longest alias wins, and
 * each term is linked once per piece of text.
 */
import { bank, type GlossaryTerm } from "@/lib/bank";

const byAlias = new Map<string, GlossaryTerm>();
for (const t of bank.glossary) for (const a of t.aliases) byAlias.set(a.toLowerCase(), t);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const aliases = [...byAlias.keys()].sort((a, b) => b.length - a.length);
// Not preceded or followed by a letter/digit, so "graph" doesn't match "paragraph".
const pattern = new RegExp(`(?<![A-Za-z0-9])(${aliases.map(escape).join("|")})(?![A-Za-z0-9])`, "gi");

export type Segment = { text: string; term?: GlossaryTerm };

export function segmentTerms(text: string, alreadyLinked?: Set<string>): Segment[] {
  const out: Segment[] = [];
  const linked = alreadyLinked ?? new Set<string>();
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const term = byAlias.get(m[0].toLowerCase());
    if (!term || linked.has(term.id)) continue;
    linked.add(term.id);
    if (m.index! > last) out.push({ text: text.slice(last, m.index) });
    out.push({ text: m[0], term });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export function termsIn(text: string): GlossaryTerm[] {
  return segmentTerms(text).flatMap((s) => (s.term ? [s.term] : []));
}
