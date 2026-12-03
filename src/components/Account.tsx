"use client";
/** Sign-in state in the header, and the one-time sync start-up. Both render nothing when accounts aren't configured. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { signOut, startSync, useAccount } from "@/lib/sync";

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

export function AccountButton() {
  const a = useAccount();
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  if (a.status === "off" || a.status === "loading") return null;
  if (a.status === "signed-out" || !a.email) {
    return (
      <Link href={`/login?next=${encodeURIComponent(path || "/today")}`} className="shrink-0 rounded-md px-2 py-1.5 text-[0.9rem] font-semibold text-cobalt hover:bg-white sm:text-[0.95rem]">
        Sign in
      </Link>
    );
  }
  const dot = a.status === "synced" ? "bg-right" : a.status === "syncing" ? "bg-cobalt" : "bg-amber";
  return (
    <details ref={menu} className="relative shrink-0">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md px-2 py-1.5 text-[0.9rem] font-semibold text-ink-2 hover:bg-white sm:text-[0.95rem]" aria-label="Account">
        <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden />
        <span className="hidden max-w-[12rem] truncate sm:inline">{a.email}</span>
        <span className="sm:hidden">Account</span>
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-64 rounded-md border border-rule bg-white px-4 py-3 text-sm shadow-[0_8px_24px_rgba(24,35,58,0.12)]">
        <p className="truncate font-semibold text-ink">{a.email}</p>
        <p className="mt-1 text-ink-2" aria-live="polite">
          {a.status in STATUS_TEXT ? STATUS_TEXT[a.status as keyof typeof STATUS_TEXT] : ""}
        </p>
        <button
          type="button"
          className="btn btn-quiet mt-3 w-full"
          onClick={async () => {
            menu.current?.removeAttribute("open");
            await signOut();
          }}
        >
          Sign out
        </button>
      </div>
    </details>
  );
}
