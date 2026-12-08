"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authMessage, callbackUrl, Divider, inputCls, NotConfigured, OAuthButtons, passwordProblem, PasswordField, safeNext } from "@/components/AuthBits";
import { updateLearner } from "@/lib/store";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";
import { useAccount } from "@/lib/sync";

export function SignupClient() {
  const params = useSearchParams();
  const router = useRouter();
  const account = useAccount();
  const next = safeNext(params.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (!supabaseConfigured) return <NotConfigured />;

  if (account.email) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">You have an account</h1>
        <p className="text-ink-2">You're logged in as {account.email}.</p>
        <div className="flex flex-wrap gap-3">
          <Link href={next} className="btn btn-primary">
            Continue
          </Link>
          <Link href="/account" className="btn btn-quiet">
            Your account
          </Link>
        </div>
      </section>
    );
  }

  if (sentTo) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Check your email</h1>
        <p>
          We sent a link to <strong>{sentTo}</strong>. Open it to confirm your email and you're in. Anything you've done in this browser comes with you.
        </p>
        <p className="text-sm text-ink-2">Nothing there after a minute? Check spam, or go back and check the address.</p>
        <button type="button" className="btn btn-quiet" onClick={() => setSentTo(null)}>
          Use a different email
        </button>
      </section>
    );
  }

  const pwProblem = passwordProblem(password, email);
  const nameProblem = name.trim().length === 0 ? "Add a name (a first name is fine)." : name.trim().length > 40 ? "Keep it under 40 characters." : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (pwProblem || nameProblem || !email.includes("@")) return;
    setBusy(true);
    setError(null);
    const display = name.trim();
    const { data, error } = await getSupabase()!.auth.signUp({
      email: email.trim(),
      password,
      options: { emailRedirectTo: callbackUrl(next), data: { display_name: display } },
    });
    setBusy(false);
    if (error) {
      setError(authMessage(error.message));
      return;
    }
    updateLearner((s) => ({ ...s, profile: { ...s.profile, name: display } }));
    // With email confirmation on (recommended), there's no session until the link is opened.
    if (data.session) router.push(next);
    else if (data.user && (data.user.identities?.length ?? 0) === 0) setError(authMessage("already registered"));
    else setSentTo(email.trim());
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">Create your account</h1>
        <p className="mt-2 text-ink-2">Free. Keeps your progress, streak, mistake log and notebook on every device. Anything you've already done in this browser comes with you.</p>
      </div>

      {error && (
        <p className="rounded-md bg-wrong-wash px-4 py-3" role="alert">
          {error}
        </p>
      )}

      <OAuthButtons next={next} onError={setError} verb="Sign up" />
      <Divider text="or with your email" />

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1">
          <label htmlFor="name" className="block font-semibold">
            Name
          </label>
          <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="What should we call you?" />
          {touched && nameProblem && <p className="text-sm text-wrong">{nameProblem}</p>}
        </div>
        <div className="space-y-1">
          <label htmlFor="email" className="block font-semibold">
            Email
          </label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} placeholder="you@school.edu" />
          {touched && !email.includes("@") && <p className="text-sm text-wrong">Enter your email address.</p>}
        </div>
        <PasswordField
          id="password"
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={password.length === 0 ? "At least 8 characters." : pwProblem ?? "Looks good."}
        />
        <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy}>
          {busy ? "Creating your account..." : "Create account"}
        </button>
      </form>

      <p className="text-ink-2">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-cobalt underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
      <p className="text-sm text-ink-2">
        No account needed to practice: everything works without one and is saved in this browser.{" "}
        <Link href="/today" className="font-semibold text-cobalt underline-offset-4 hover:underline">
          Keep going without one
        </Link>
        . We never sell your data or show ads.
      </p>
    </section>
  );
}
