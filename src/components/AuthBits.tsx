"use client";
/** Pieces shared by the sign-up, log-in and password pages. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { authMessage } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase/client";
import { enabledProviders, type Provider } from "@/lib/supabase/providers";
import { DEV } from "./Account";

export { authMessage, passwordProblem, safeNext } from "@/lib/auth";

export function callbackUrl(next: string): string {
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

const PROVIDER_NAME: Record<Provider, string> = { google: "Google", github: "GitHub" };

/** Only the providers that are switched on in Supabase, with the divider; nothing if there are none. */
export function OAuthButtons({ next, onError, verb = "Continue", divider }: { next: string; onError: (m: string) => void; verb?: string; divider?: string }) {
  const [busy, setBusy] = useState<Provider | null>(null);
  const [providers, setProviders] = useState<Provider[]>([]);
  useEffect(() => {
    let live = true;
    void enabledProviders().then((p) => live && setProviders(p));
    return () => {
      live = false;
    };
  }, []);
  async function go(provider: Provider) {
    setBusy(provider);
    const { error } = await getSupabase()!.auth.signInWithOAuth({ provider, options: { redirectTo: callbackUrl(next) } });
    if (error) {
      onError(authMessage(error.message));
      setBusy(null);
    }
  }
  if (providers.length === 0) return null;
  return (
    <>
      <div className="grid gap-2">
        {providers.map((p) => (
          <button key={p} type="button" className="btn btn-quiet justify-center" onClick={() => go(p)} disabled={busy !== null}>
            {busy === p ? `Opening ${PROVIDER_NAME[p]}...` : `${verb} with ${PROVIDER_NAME[p]}`}
          </button>
        ))}
      </div>
      <Divider text={divider} />
    </>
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
