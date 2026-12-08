"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authMessage, callbackUrl, Divider, inputCls, NotConfigured, OAuthButtons, PasswordField, safeNext } from "@/components/AuthBits";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";
import { signOut, useAccount } from "@/lib/sync";

type Mode = "password" | "link" | "reset";

export function LoginClient() {
  const params = useSearchParams();
  const router = useRouter();
  const account = useAccount();
  const next = safeNext(params.get("next"));
  const [mode, setMode] = useState<Mode>(params.get("mode") === "reset" ? "reset" : "password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<null | "link" | "reset">(null);
  const [error, setError] = useState<string | null>(params.get("error"));

  if (!supabaseConfigured) return <NotConfigured />;

  if (account.email) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">You're logged in</h1>
        <p className="text-ink-2">As {account.email}. Your progress, mistake log and notebook are saved to your account and follow you to any device you log in on.</p>
        <div className="flex flex-wrap gap-3">
          <Link href={next} className="btn btn-primary">
            Continue
          </Link>
          <Link href="/account" className="btn btn-quiet">
            Your account
          </Link>
          <button type="button" className="btn btn-quiet" onClick={() => signOut()}>
            Log out
          </button>
        </div>
      </section>
    );
  }

  async function withPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase()!.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError(authMessage(error.message));
    else router.push(next);
  }

  async function withLink(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase()!.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: callbackUrl(next), shouldCreateUser: true } });
    setBusy(false);
    if (error) setError(authMessage(error.message));
    else setSent("link");
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await getSupabase()!.auth.resetPasswordForEmail(email.trim(), { redirectTo: callbackUrl("/account/password?reset=1") });
    setBusy(false);
    if (error) setError(authMessage(error.message));
    else setSent("reset");
  }

  if (sent) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Check your email</h1>
        <p>
          {sent === "link" ? "We sent a log-in link to " : "If there's an account for "}
          <strong>{email.trim()}</strong>
          {sent === "link" ? ". It works once and expires in an hour." : ", we sent a link to set a new password. It expires in an hour."} You can close this tab.
        </p>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={() => {
            setSent(null);
            setMode("password");
          }}
        >
          Back to log in
        </button>
      </section>
    );
  }

  const emailField = (
    <div className="space-y-1">
      <label htmlFor="email" className="block font-semibold">
        Email
      </label>
      <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="you@school.edu" />
    </div>
  );

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{mode === "reset" ? "Reset your password" : "Log in to Cruxle"}</h1>
        <p className="mt-2 text-ink-2">
          {mode === "reset"
            ? "Enter your email and we'll send a link to set a new password."
            : "Pick up where you left off on any device. Anything you've done in this browser is merged into your account, not replaced."}
        </p>
      </div>

      {error && (
        <p className="rounded-md bg-wrong-wash px-4 py-3" role="alert">
          {error}
        </p>
      )}

      {mode !== "reset" && (
        <>
          <OAuthButtons next={next} onError={setError} />
          <Divider />
        </>
      )}

      {mode === "password" && (
        <form onSubmit={withPassword} className="space-y-4">
          {emailField}
          <PasswordField id="password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
          <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy || !email.includes("@") || !password}>
            {busy ? "Logging in..." : "Log in"}
          </button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button type="button" className="font-semibold text-cobalt underline-offset-4 hover:underline" onClick={() => setMode("reset")}>
              Forgot your password?
            </button>
            <button type="button" className="font-semibold text-cobalt underline-offset-4 hover:underline" onClick={() => setMode("link")}>
              Email me a log-in link instead
            </button>
          </div>
        </form>
      )}

      {mode === "link" && (
        <form onSubmit={withLink} className="space-y-4">
          {emailField}
          <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy || !email.includes("@")}>
            {busy ? "Sending..." : "Email me a link"}
          </button>
          <button type="button" className="text-sm font-semibold text-cobalt underline-offset-4 hover:underline" onClick={() => setMode("password")}>
            Use a password instead
          </button>
        </form>
      )}

      {mode === "reset" && (
        <form onSubmit={reset} className="space-y-4">
          {emailField}
          <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy || !email.includes("@")}>
            {busy ? "Sending..." : "Send reset link"}
          </button>
          <button type="button" className="text-sm font-semibold text-cobalt underline-offset-4 hover:underline" onClick={() => setMode("password")}>
            Back to log in
          </button>
        </form>
      )}

      <p className="text-ink-2">
        New here?{" "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-semibold text-cobalt underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </section>
  );
}
