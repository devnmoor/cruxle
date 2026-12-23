import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { segmentTerms } from "@/lib/glossary";
import { paymentsOn, SUPPORT_EMAIL } from "@/lib/plan";
import { AccountButton } from "./Account";
import { TermButton } from "./Glossary";

/** Wordmark: the marker sits behind "crux", the part of the name that matters. */
export function Wordmark({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <span className={`font-extrabold tracking-tight ${size === "lg" ? "text-3xl" : "text-xl"}`} aria-label="Cruxle">
      <span className="marker">crux</span>le
    </span>
  );
}

/** Copyright line at the bottom of every page (rendered once, in the root layout). */
export function SiteFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto max-w-6xl px-5 py-5 text-sm text-ink-2">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p>© {new Date().getFullYear()} Nora Moor. All rights reserved.</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-1" aria-label="Footer">
            <Link href="/pricing" className="hover:text-ink">Pricing</Link>
            <Link href="/terms" className="hover:text-ink">{paymentsOn ? "Terms and refunds" : "Terms"}</Link>
            <Link href="/privacy" className="hover:text-ink">Privacy</Link>
            {SUPPORT_EMAIL && <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-ink">Contact</a>}
          </nav>
        </div>
      </div>
    </footer>
  );
}

const NAV = [
  { href: "/today", label: "Today" },
  { href: "/daily", label: "Daily Crux" },
  { href: "/mistakes", label: "Mistakes" },
  { href: "/notebook", label: "Notebook" },
  { href: "/toolbox", label: "Toolbox" },
  { href: "/progress", label: "Progress" },
];

export function AppHeader({ right }: { right?: ReactNode }) {
  return (
    <header className="border-b border-rule bg-paper/90 backdrop-blur sticky top-0 z-20">
      {/* Phones: logo and account on one row, the nav on its own row below. */}
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 pb-1.5 pt-2.5 sm:flex-nowrap sm:gap-6 sm:px-5 sm:py-3">
        <Link href="/" className="shrink-0">
          <Wordmark />
        </Link>
        <nav className="order-last -mx-2 flex w-[calc(100%+1rem)] min-w-0 gap-0.5 overflow-x-auto text-[0.95rem] sm:order-none sm:mx-0 sm:w-auto sm:gap-1" aria-label="Main">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="shrink-0 whitespace-nowrap rounded-md px-2 py-1.5 font-semibold text-ink-2 hover:bg-white hover:text-ink sm:px-2.5">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          {right && <div className="hidden items-center gap-3 text-sm text-ink-2 sm:flex">{right}</div>}
          <AccountButton />
        </div>
      </div>
    </header>
  );
}

/**
 * Tiny, safe renderer for problem statements: paragraphs, "- " bullets, `code`,
 * **bold**, *italic*. With `terms`, glossary terms become tappable definitions
 * (each term once per text, never inside code).
 */
export function RichText({ text, className = "", terms = false }: { text: string; className?: string; terms?: boolean }) {
  const blocks = text.split(/\n{2,}/);
  const linked = terms ? new Set<string>() : null;
  const inline = (s: string) => renderInline(s, linked);
  return (
    <div className={`prose-problem ${className}`}>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.every((l) => l.trim().startsWith("- "))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{inline(l.trim().slice(2))}</li>
              ))}
            </ul>
          );
        }
        return <p key={i}>{inline(lines.join(" "))}</p>;
      })}
    </div>
  );
}

function renderInline(s: string, linked: Set<string> | null): ReactNode {
  const parts = s.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  const plain = (t: string) =>
    linked
      ? segmentTerms(t, linked).map((seg, j) =>
          seg.term ? (
            <TermButton key={j} term={seg.term}>
              {seg.text}
            </TermButton>
          ) : (
            <Fragment key={j}>{seg.text}</Fragment>
          ),
        )
      : t;
  return parts.map((part, i) => {
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}>{plain(part.slice(2, -2))}</strong>;
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) return <em key={i}>{plain(part.slice(1, -1))}</em>;
    return <Fragment key={i}>{plain(part)}</Fragment>;
  });
}

/** One line of text where `backticks` mean code, and nothing else is special. */
export function CodeText({ text }: { text: string }) {
  return text.split(/(`[^`]+`)/g).map((part, i) =>
    part.length > 2 && part.startsWith("`") && part.endsWith("`") ? (
      <code key={i} className="rounded bg-[#eef1f6] px-1 py-0.5 font-mono text-[0.92em]">
        {part.slice(1, -1)}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

export function Pre({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-md bg-[#eef1f6] px-3.5 py-3 font-mono text-[0.86rem] leading-relaxed whitespace-pre">{children}</pre>
  );
}

export function Meter({ value, color = "var(--color-cobalt)", label }: { value: number; color?: string; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div role="meter" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full rounded-full bg-grid">
      <div className="h-2 rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
