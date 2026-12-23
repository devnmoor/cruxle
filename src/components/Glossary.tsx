"use client";
/**
 * Tappable definitions. Any glossary term in a problem, a step prompt or an
 * option can be opened in a side panel (a bottom sheet on phones) without losing
 * your place. One panel for the whole page, so it never covers what you're reading.
 */
import Link from "next/link";
import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { glossaryById, type GlossaryTerm } from "@/lib/bank";
import { segmentTerms, termsIn } from "@/lib/glossary";

const Ctx = createContext<{ open: (id: string) => void; close: () => void } | null>(null);

/**
 * `brief` is for tests: the definition only, without "when to use it" (which would
 * answer the question) and without links that leave the page.
 */
export function GlossaryProvider({ children, brief = false }: { children: React.ReactNode; brief?: boolean }) {
  const [termId, setTermId] = useState<string | null>(null);
  const open = useCallback((id: string) => setTermId(id), []);
  const close = useCallback(() => setTermId(null), []);
  const value = useMemo(() => ({ open, close }), [open, close]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {termId && glossaryById[termId] && <GlossaryPanel term={glossaryById[termId]} onClose={close} onOpen={open} brief={brief} />}
    </Ctx.Provider>
  );
}

function useGlossary() {
  return useContext(Ctx);
}

const noop = () => {};
/** For moving to a new screen: an open definition would cover it, mostly on phones. */
export function useCloseGlossary(): () => void {
  return useGlossary()?.close ?? noop;
}

function GlossaryPanel({ term, onClose, onOpen, brief }: { term: GlossaryTerm; onClose: () => void; onOpen: (id: string) => void; brief: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [term.id, onClose]);
  const related = termsIn(`${term.short} ${term.when}`).filter((t) => t.id !== term.id).slice(0, 4);
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      role="dialog"
      aria-label={`Definition: ${term.term}`}
      className="fixed inset-x-0 bottom-0 z-40 max-h-[70dvh] overflow-y-auto border-t border-rule bg-white px-5 pb-6 pt-4 shadow-[0_-8px_24px_rgba(24,35,58,0.12)] outline-none sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[25rem] sm:rounded-lg sm:border"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-lg font-extrabold leading-snug">{term.term}</h2>
        <button type="button" onClick={onClose} className="rounded-md px-2 py-1 text-sm font-semibold text-ink-2 hover:bg-paper" aria-label="Close definition">
          Close
        </button>
      </div>
      <p className="mt-2">{term.short}</p>
      {brief ? (
        <p className="mt-2 text-sm text-ink-2">During a test you see the definition only. The full entry, with when to use it, is in the toolbox afterwards.</p>
      ) : (
        <>
          <p className="mt-2 text-ink-2">
            <strong className="text-ink">When to use it:</strong> {term.when}
          </p>
          {term.cost && <p className="mt-2 text-sm text-ink-2">Cost: {term.cost}</p>}
          {term.example && <pre className="mt-3 overflow-x-auto rounded-md bg-[#eef1f6] px-3 py-2.5 font-mono text-[0.82rem] leading-relaxed">{term.example}</pre>}
        </>
      )}
      {!brief && related.length > 0 && (
        <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
          Related:
          {related.map((t) => (
            <button key={t.id} type="button" onClick={() => onOpen(t.id)} className="rounded-full border border-rule px-2 py-0.5 font-semibold text-ink hover:border-ink-2">
              {t.term}
            </button>
          ))}
        </p>
      )}
      {!brief && (
        // A new tab, so a session or Daily Crux in progress isn't lost.
        <Link href={`/toolbox#${term.id}`} target="_blank" className="mt-4 inline-block text-sm font-semibold text-cobalt underline-offset-4 hover:underline">
          Open in the toolbox (new tab)
        </Link>
      )}
    </aside>
  );
}

export function TermButton({ term, children }: { term: GlossaryTerm; children: React.ReactNode }) {
  const g = useGlossary();
  if (!g) return <>{children}</>;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        g.open(term.id);
      }}
      className="inline rounded-[3px] border-b-2 border-dotted border-cobalt/60 text-left text-inherit hover:bg-cobalt-wash"
      title={`What's ${term.term}?`}
    >
      {children}
    </button>
  );
}

/** Plain text with glossary terms made tappable (each term once per call, or per shared `linked` set). */
export function GlossaryText({ text, linked }: { text: string; linked?: Set<string> }) {
  const segs = useMemo(() => segmentTerms(text, linked), [text, linked]);
  return (
    <>
      {segs.map((s, i) =>
        s.term ? (
          <TermButton key={i} term={s.term}>
            {s.text}
          </TermButton>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </>
  );
}

/** A row of term chips, for places where text itself can't hold buttons (inside option buttons). */
export function TermChips({ texts, exclude = [] }: { texts: string[]; exclude?: string[] }) {
  const g = useGlossary();
  const terms = useMemo(() => {
    const seen = new Set<string>(exclude);
    const out: GlossaryTerm[] = [];
    for (const t of texts.flatMap((x) => termsIn(x))) {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        out.push(t);
      }
    }
    return out;
  }, [texts, exclude]);
  if (!g || terms.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm text-ink-2">
      <span>Look up:</span>
      {terms.map((t) => (
        <button key={t.id} type="button" onClick={() => g.open(t.id)} className="rounded-full border border-rule bg-white px-2.5 py-0.5 font-semibold text-ink hover:border-cobalt">
          {t.term}
        </button>
      ))}
    </div>
  );
}
