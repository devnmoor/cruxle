"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { SignUpNudge } from "@/components/Account";
import { patternById, problemById, type PatternId } from "@/lib/bank";
import { explain } from "@/lib/engine/explain";
import { explainContextFor, parseKey } from "@/lib/engine/mistakes";
import { dateKey } from "@/lib/engine/rng";
import { removeFromNotebook, saveToNotebook, setNotebookNote, type NotebookEntry } from "@/lib/engine/state";
import { notebookMarkdown } from "@/lib/notebookExport";
import { getLearner, updateLearner, useHydrated, useLearner } from "@/lib/store";
import { loadWalkthroughs } from "@/lib/walkthrough";

function NoteBox({ entry }: { entry: NotebookEntry }) {
  const [text, setText] = useState(entry.note);
  const [saved, setSaved] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Follow edits from another device (sync) unless this box has unsaved typing.
  useEffect(() => {
    if (saved) setText(entry.note);
  }, [entry.note, saved]);
  const save = (v: string) => {
    updateLearner((s) => setNotebookNote(s, entry.id, v, new Date()));
    setSaved(true);
  };
  return (
    <div>
      <label htmlFor={`note-${entry.id}`} className="mb-1 flex items-baseline justify-between text-sm font-semibold text-ink-2">
        <span>Your notes</span>
        <span className="font-normal text-ink-3" aria-live="polite">
          {saved ? (text ? "Saved" : "") : "Saving..."}
        </span>
      </label>
      <textarea
        id={`note-${entry.id}`}
        value={text}
        rows={3}
        onChange={(e) => {
          setText(e.target.value);
          setSaved(false);
          if (timer.current) clearTimeout(timer.current);
          const v = e.target.value;
          timer.current = setTimeout(() => save(v), 700);
        }}
        onBlur={() => {
          if (timer.current) clearTimeout(timer.current);
          if (!saved) save(text);
        }}
        placeholder="In your own words: what's the trick, and how will you spot it next time?"
        className="w-full rounded-md border border-rule bg-white px-3 py-2 text-[0.98rem] focus:border-cobalt focus:outline-none"
      />
    </div>
  );
}

export function NotebookClient() {
  const hydrated = useHydrated();
  const learner = useLearner();
  const [topic, setTopic] = useState<PatternId | "all">("all");
  const [query, setQuery] = useState("");
  const [removed, setRemoved] = useState<NotebookEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const entries = useMemo(
    () => learner.notebook.filter((e) => !e.deletedAt && parseKey(e.id)).sort((a, b) => (a.savedAt < b.savedAt ? 1 : -1)),
    [learner.notebook],
  );

  // Jump to an entry linked as /notebook#<key>.
  useEffect(() => {
    if (!hydrated || !window.location.hash) return;
    document.getElementById(decodeURIComponent(window.location.hash.slice(1)))?.scrollIntoView({ block: "start" });
  }, [hydrated]);

  if (!hydrated) return null;

  const q = query.trim().toLowerCase();
  const rows = entries
    .map((e) => ({ e, ref: parseKey(e.id)!, ex: explain(e.id, { pick: e.pick }) }))
    .filter((r) => r.ex)
    .filter((r) => topic === "all" || r.ex!.problem.pattern === topic)
    .filter((r) => !q || `${r.ex!.problem.title} ${r.ex!.label} ${r.ex!.question} ${r.e.note}`.toLowerCase().includes(q));
  const topics = [...new Set(entries.map((e) => problemById[parseKey(e.id)!.problemId].pattern))];

  async function exportAll() {
    setExporting(true);
    const walks = await loadWalkthroughs();
    const s = getLearner();
    const items = entries.map((entry) => {
      const ex = explain(entry.id, { ...explainContextFor(s, entry.id), pick: entry.pick ?? explainContextFor(s, entry.id).pick })!;
      return { ex, w: walks[ex.problem.id] ?? null, entry };
    });
    const blob = new Blob([notebookMarkdown(items)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `cruxle-notebook-${dateKey()}.md`;
    a.click();
    URL.revokeObjectURL(a.href);
    setExporting(false);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight">Your notebook</h1>
          <p className="mt-2 max-w-[62ch] text-ink-2">The step-by-step explanations you saved, with your own notes. Open any of them to read it again or watch its video.</p>
        </div>
        {entries.length > 0 && (
          <button type="button" className="btn btn-quiet" onClick={exportAll} disabled={exporting}>
            {exporting ? "Preparing..." : "Download as notes (.md)"}
          </button>
        )}
      </div>

      {removed && (
        <p className="flex flex-wrap items-center gap-3 rounded-lg bg-white px-4 py-3 ring-1 ring-rule" role="status">
          Removed {problemById[parseKey(removed.id)!.problemId].title} from your notebook.
          <button
            type="button"
            className="font-semibold text-cobalt"
            onClick={() => {
              updateLearner((s) => saveToNotebook(s, removed.id, new Date(), removed.pick));
              setRemoved(null);
            }}
          >
            Undo
          </button>
        </p>
      )}

      {entries.length === 0 ? (
        <section className="sheet-plain space-y-3 px-6 py-6">
          <h2 className="text-xl font-bold">Nothing saved yet</h2>
          <p className="max-w-[60ch] text-ink-2">
            Open a mistake, read its step-by-step explanation or watch the video, and press <strong>Save to notebook</strong>. It ends up here, where you can add notes in your own words.
          </p>
          <Link href="/mistakes" className="btn btn-primary">
            Go to your mistakes
          </Link>
        </section>
      ) : (
        <>
          <SignUpNudge what="your notebook" />
          <div className="flex flex-wrap gap-2">
            <select value={topic} onChange={(e) => setTopic(e.target.value as PatternId | "all")} className="rounded-lg border border-rule bg-white px-3 py-2 text-sm font-semibold" aria-label="Topic">
              <option value="all">All topics ({entries.length})</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {patternById[t].name}
                </option>
              ))}
            </select>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your notebook"
              className="min-w-0 flex-1 rounded-lg border border-rule bg-white px-3 py-2 text-sm sm:max-w-xs"
              aria-label="Search your notebook"
            />
          </div>
          <ul className="space-y-4">
            {rows.map(({ e, ex }) => {
              const href = `/explain?q=${encodeURIComponent(e.id)}&from=notebook`;
              return (
                <li key={e.id} id={e.id} className="sheet-plain scroll-mt-24 space-y-3 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: patternById[ex!.problem.pattern].color }}>
                      {patternById[ex!.problem.pattern].name}
                    </span>
                    <span className="font-semibold text-ink-2">{ex!.label}</span>
                    <span className="ml-auto text-ink-3">Saved {new Date(e.savedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold leading-snug">{ex!.problem.title}</h2>
                    {ex!.ref.kind !== "code" && <p className="text-ink-2">{ex!.question}</p>}
                  </div>
                  <p className="rounded-md bg-right-wash px-3 py-2 text-[0.97rem]">
                    <strong>The crux:</strong> {ex!.crux}
                  </p>
                  <NoteBox entry={e} />
                  <div className="flex flex-wrap gap-2">
                    <Link href={href} className="btn btn-primary px-3.5 py-2 text-[0.95rem]">
                      Step by step
                    </Link>
                    <Link href={`${href}&view=video`} className="btn btn-quiet px-3.5 py-2 text-[0.95rem]">
                      Watch the video
                    </Link>
                    <button
                      type="button"
                      className="px-2 text-[0.95rem] font-semibold text-ink-2 hover:text-wrong"
                      onClick={() => {
                        updateLearner((s) => removeFromNotebook(s, e.id, new Date()));
                        setRemoved(e);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {rows.length === 0 && <p className="text-ink-2">Nothing matches.</p>}
        </>
      )}
    </div>
  );
}
