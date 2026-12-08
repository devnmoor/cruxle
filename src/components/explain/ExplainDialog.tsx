"use client";
/** An explanation in a full-screen panel, for places where leaving the page would lose work (a session in progress). */
import { useEffect, useRef, useState } from "react";
import { Explanation, type ExplainView } from "./Explanation";

export function ExplainDialog({ qkey, label, view = "steps" }: { qkey: string; label: string; view?: ExplainView }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      opener.current?.focus();
    };
  }, [open]);
  return (
    <>
      <button ref={opener} type="button" className="btn btn-primary mt-3" onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-center bg-ink/40 sm:p-6" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Step-by-step explanation" className="h-full w-full max-w-4xl overflow-y-auto bg-paper px-5 pb-16 pt-4 outline-none sm:rounded-lg">
            <div className="sticky top-0 z-10 -mx-5 mb-4 flex items-center justify-between border-b border-rule bg-paper/95 px-5 py-2 backdrop-blur">
              <span className="font-bold">Step by step</span>
              <button type="button" className="btn btn-quiet px-3 py-1.5" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <Explanation qkey={qkey} view={view} />
          </div>
        </div>
      )}
    </>
  );
}
