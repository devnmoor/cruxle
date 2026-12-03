"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { signOut, useAccount } from "@/lib/sync";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";

type Provider = "google" | "github";

export function LoginClient() {
  const params = useSearchParams();
  const account = useAccount();
  const nextParam = params.get("next") ?? "/today";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/today";
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<null | Provider | "email">(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error"));

  if (!supabaseConfigured) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Accounts aren't switched on here</h1>
        <p className="text-ink-2">
          This copy of Cruxle runs without accounts. Your progress is saved in this browser, and you can move it to another device with Export and Import on the Progress page.
        </p>
        <Link href="/today" className="btn btn-primary">
          Go to today
        </Link>
      </section>
    );
  }

  if (account.email) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">You're signed in</h1>
        <p className="text-ink-2">As {account.email}. Your progress is saved to your account and follows you to any device you sign in on.</p>
        <div className="flex flex-wrap gap-3">
          <Link href={next} className="btn btn-primary">
            Continue
          </Link>
          <button type="button" className="btn btn-quiet" onClick={() => signOut()}>
            Sign out
          </button>
        </div>
      </section>
    );
  }

  const redirectTo = () => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

  async function oauth(provider: Provider) {
    setBusy(provider);
    setError(null);
    const { error } = await getSupabase()!.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo() } });
    if (error) {
      setError(error.message);
      setBusy(null);
    }
  }

  async function magicLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy("email");
    setError(null);
    const { error } = await getSupabase()!.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo() } });
    setBusy(null);
    if (error) setError(error.message);
    else setSent(true);
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Sign in to Cruxle</h1>
        <p className="mt-2 text-ink-2">
          Keep your progress, streak and test scores on every device. Anything you've done in this browser comes with you: it's merged into your account, not replaced.
        </p>
      </div>

      {error && <p className="rounded-md bg-wrong-wash px-4 py-3">{error}</p>}

      <div className="grid gap-2">
        <button type="button" className="btn btn-quiet justify-center" onClick={() => oauth("google")} disabled={busy !== null}>
          {busy === "google" ? "Opening Google..." : "Continue with Google"}
        </button>
        <button type="button" className="btn btn-quiet justify-center" onClick={() => oauth("github")} disabled={busy !== null}>
          {busy === "github" ? "Opening GitHub..." : "Continue with GitHub"}
        </button>
      </div>

      <div className="flex items-center gap-3 text-sm text-ink-3" aria-hidden>
        <span className="h-px flex-1 bg-rule" />
        or
        <span className="h-px flex-1 bg-rule" />
      </div>

      {sent ? (
        <p className="rounded-md bg-right-wash px-4 py-3">
          Check <strong>{email.trim()}</strong> for a sign-in link. It works once and expires in an hour. You can close this tab.
        </p>
      ) : (
        <form onSubmit={magicLink} className="space-y-2">
          <label htmlFor="email" className="block font-semibold">
            Email me a sign-in link
          </label>
          <div className="flex gap-2">
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@school.edu"
              className="min-w-0 flex-1 rounded-md border border-rule bg-white px-3 py-2.5 text-[1rem] focus:border-cobalt focus:outline-none"
            />
            <button type="submit" className="btn btn-primary" disabled={busy !== null || !email.includes("@")}>
              {busy === "email" ? "Sending" : "Send link"}
            </button>
          </div>
          <p className="text-sm text-ink-2">No password to remember.</p>
        </form>
      )}

      <p className="text-sm text-ink-2">
        No account needed to practice: everything works signed out and is saved in this browser. <Link href="/today" className="font-semibold text-cobalt underline-offset-4 hover:underline">Keep going without one</Link>.
      </p>
    </section>
  );
}
