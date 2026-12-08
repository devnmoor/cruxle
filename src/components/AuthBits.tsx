"use client";
/** Pieces shared by the sign-up, log-in and password pages. */
import Link from "next/link";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { DEV } from "./Account";

export type Provider = "google" | "github";

/** Only same-site paths, never a full URL from the query string. */
export function safeNext(raw: string | null, fallback = "/today"): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") ? raw : fallback;
}

export function callbackUrl(next: string): string {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

const COMMON = new Set(["password", "password1", "12345678", "123456789", "qwertyui", "iloveyou", "11111111", "abcdefgh", "cruxle123", "letmein1"]);

/** Why a password won't do, or null. (The server enforces its own minimum too.) */
export function passwordProblem(pw: string, email = ""): string | null {
  if (pw.length < 8) return "Use at least 8 characters.";
  if (pw.length > 72) return "Use at most 72 characters.";
  if (COMMON.has(pw.toLowerCase())) return "That password is too common. Pick something only you would use.";
  if (/^(.)\1+$/.test(pw)) return "Don't repeat one character.";
  if (email && pw.toLowerCase() === email.toLowerCase().split("@")[0]) return "Don't use your email name as your password.";
  return null;
}

/** Friendlier wording for the errors people actually hit. */
export function authMessage(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered")) return "There's already an account with this email. Log in instead, or reset your password.";
  if (m.includes("invalid login credentials")) return "That email and password don't match. Check them, or reset your password.";
  if (m.includes("email not confirmed")) return "Confirm your email first: open the link we sent you. Check spam if it isn't there.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries. Wait a minute and try again.";
  if (m.includes("password should be")) return raw;
  return raw;
}

export function OAuthButtons({ next, onError, verb = "Continue" }: { next: string; onError: (m: string) => void; verb?: string }) {
  const [busy, setBusy] = useState<Provider | null>(null);
  async function go(provider: Provider) {
    setBusy(provider);
    const { error } = await getSupabase()!.auth.signInWithOAuth({ provider, options: { redirectTo: callbackUrl(next) } });
    if (error) {
      onError(authMessage(error.message));
      setBusy(null);
    }
  }
  return (
    <div className="grid gap-2">
      <button type="button" className="btn btn-quiet justify-center" onClick={() => go("google")} disabled={busy !== null}>
        {busy === "google" ? "Opening Google..." : `${verb} with Google`}
      </button>
      <button type="button" className="btn btn-quiet justify-center" onClick={() => go("github")} disabled={busy !== null}>
        {busy === "github" ? "Opening GitHub..." : `${verb} with GitHub`}
      </button>
    </div>
  );
}

export function Divider({ text = "or" }: { text?: string }) {
  return (
    <div className="flex items-center gap-3 text-sm text-ink-3" aria-hidden>
      <span className="h-px flex-1 bg-rule" />
      {text}
      <span className="h-px flex-1 bg-rule" />
    </div>
  );
}

export const inputCls = "w-full rounded-md border border-rule bg-white px-3 py-2.5 text-[1rem] focus:border-cobalt focus:outline-none";

export function PasswordField({
  id,
  label,
  value,
  onChange,
  autoComplete,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: "new-password" | "current-password";
  hint?: string | null;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="block font-semibold">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type={show ? "text" : "password"}
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${inputCls} min-w-0 flex-1`}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <button type="button" className="btn btn-quiet px-3" onClick={() => setShow((x) => !x)} aria-pressed={show}>
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-ink-2">
          {hint}
        </p>
      )}
    </div>
  );
}

export function NotConfigured() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-extrabold tracking-tight">Accounts aren't switched on here</h1>
      <p className="text-ink-2">
        This copy of Cruxle runs without accounts. Your progress, mistake log and notebook are saved in this browser, and you can move them to another device with Export and Import on the
        Progress page.
      </p>
      {DEV && (
        <div className="rounded-lg bg-amber-wash px-4 py-3 text-[0.95rem]">
          <p className="font-bold">For the developer</p>
          <p>
            Sign-up, log-in and syncing turn on when <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="font-mono">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> are set
            (and <code className="font-mono">SUPABASE_SECRET_KEY</code> for deleting accounts and saving test scores). The steps are in <code className="font-mono">docs/SUPABASE_SETUP.md</code>. This
            box only shows in development.
          </p>
        </div>
      )}
      <Link href="/today" className="btn btn-primary">
        Go to today
      </Link>
    </section>
  );
}
