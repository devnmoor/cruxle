"use client";
/**
 * Account controls in the header (log in / sign up, or the account menu), the
 * one-time sync start-up, and the sign-up nudge. When accounts aren't
 * configured they render nothing, except in development, where "Sign up"
 * leads to a page explaining how to switch accounts on.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { signOut, startSync, useAccount } from "@/lib/sync";

export const DEV = process.env.NODE_ENV !== "production";

export function SyncStarter() {
  useEffect(() => startSync(), []);
  return null;
}

const STATUS_TEXT = {
  syncing: "Saving...",
  synced: "Saved to your account",
  offline: "Offline: saved in this browser, will sync later",
  error: "Couldn't sync right now; saved in this browser",
} as const;

export function initials(name: string | null, email: string | null): string {
  const src = (name || email || "?").trim();
  const parts = src.split(/[\s@._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (name && parts[1] ? parts[1][0] : "")).toUpperCase();
}

const AUTH_PAGES = ["/login", "/signup", "/account"];

function nextParam(path: string | null) {
  const p = path && !AUTH_PAGES.some((a) => path.startsWith(a)) ? path : "/today";
  return encodeURIComponent(p);
}

export function AccountButton() {
  const a = useAccount();
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  if (a.status === "loading") return null;
  if (a.status === "off") {
    if (!DEV) return null;
    return (
      <Link href="/signup" className="shrink-0 rounded-md bg-cobalt px-2.5 py-1.5 text-[0.9rem] font-bold text-white hover:bg-cobalt-deep" title="Accounts aren't switched on yet (development only)">
        Sign up
      </Link>
    );
  }
  if (a.status === "signed-out" || !a.email) {
    return (
      <div className="flex shrink-0 items-center gap-1">
        <Link href={`/login?next=${nextParam(path)}`} className="rounded-md px-2 py-1.5 text-[0.9rem] font-semibold text-ink-2 hover:bg-white hover:text-ink sm:text-[0.95rem]">
          Log in
        </Link>
        <Link href={`/signup?next=${nextParam(path)}`} className="rounded-md bg-cobalt px-2.5 py-1.5 text-[0.9rem] font-bold text-white hover:bg-cobalt-deep sm:text-[0.95rem]">
          Sign up
        </Link>
      </div>
    );
  }
  const dot = a.status === "synced" ? "bg-right" : a.status === "syncing" ? "bg-cobalt" : "bg-amber";
  const close = () => menu.current?.removeAttribute("open");
  return (
    <details ref={menu} className="relative shrink-0">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-1.5 py-1 text-[0.9rem] font-semibold text-ink-2 hover:bg-white sm:text-[0.95rem]" aria-label="Account menu">
        <span className="relative flex h-8 w-8 items-center justify-center rounded-full bg-ink text-[0.8rem] font-bold text-white">
          {initials(a.name, a.email)}
          <span className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-paper ${dot}`} aria-hidden />
        </span>
        <span className="hidden max-w-[10rem] truncate sm:inline">{a.name ?? a.email}</span>
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-64 rounded-md border border-rule bg-white py-2 text-sm shadow-[0_8px_24px_rgba(24,35,58,0.12)]">
        <div className="px-4 pb-2">
          {a.name && <p className="truncate font-bold text-ink">{a.name}</p>}
          <p className="truncate text-ink-2">{a.email}</p>
          <p className="mt-1 text-xs text-ink-2" aria-live="polite">
            {a.status in STATUS_TEXT ? STATUS_TEXT[a.status as keyof typeof STATUS_TEXT] : ""}
          </p>
        </div>
        <nav className="border-t border-rule pt-1" aria-label="Account">
          {[
            ["/account", "Your account"],
            ["/mistakes", "Mistakes"],
            ["/notebook", "Notebook"],
            ["/progress", "Progress"],
          ].map(([href, label]) => (
            <Link key={href} href={href} onClick={close} className="block px-4 py-1.5 font-semibold text-ink hover:bg-paper">
              {label}
            </Link>
          ))}
          <button
            type="button"
            className="block w-full px-4 py-1.5 text-left font-semibold text-ink-2 hover:bg-paper hover:text-ink"
            onClick={async () => {
              close();
              await signOut();
            }}
          >
            Log out
          </button>
        </nav>
      </div>
    </details>
  );
}

/** "Keep this on every device": shown to signed-out learners where losing local data would hurt most. */
export function SignUpNudge({ what }: { what: string }) {
  const a = useAccount();
  const path = usePathname();
  if (a.status !== "signed-out") return null;
  return (
    <aside className="flex flex-wrap items-center gap-3 rounded-lg bg-cobalt-wash px-5 py-4">
      <p className="min-w-0 flex-1">
        <strong>Saved in this browser only.</strong> Create a free account to keep {what} on every device, and never lose it if this browser's data is cleared.
      </p>
      <div className="flex gap-2">
        <Link href={`/signup?next=${nextParam(path)}`} className="btn btn-primary px-4 py-2">
          Sign up
        </Link>
        <Link href={`/login?next=${nextParam(path)}`} className="btn btn-quiet px-4 py-2">
          Log in
        </Link>
      </div>
    </aside>
  );
}
