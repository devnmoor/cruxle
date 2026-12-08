"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { authMessage, NotConfigured, passwordProblem, PasswordField } from "@/components/AuthBits";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";
import { refreshUser, useAccount } from "@/lib/sync";

/** Set a new password: after a reset link, or to add or change one while logged in. */
export function PasswordClient() {
  const params = useSearchParams();
  const account = useAccount();
  const fromReset = params.get("reset") === "1";
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (!supabaseConfigured) return <NotConfigured />;
  if (account.status === "loading") return null;
  if (!account.email) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">This link has expired</h1>
        <p className="text-ink-2">Password links work once and expire after an hour. Ask for a new one.</p>
        <Link href="/login?mode=reset" className="btn btn-primary">
          Send a new link
        </Link>
      </section>
    );
  }
  if (done) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Password saved</h1>
        <p className="text-ink-2">Use it with {account.email} next time you log in.</p>
        <Link href="/today" className="btn btn-primary">
          Go to today
        </Link>
      </section>
    );
  }

  const problem = passwordProblem(password, account.email);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problem || password !== again) return;
    setBusy(true);
    setError(null);
    const { error } = await getSupabase()!.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(authMessage(error.message));
    else {
      await refreshUser();
      setDone(true);
    }
  }

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight">{fromReset ? "Set a new password" : "Change your password"}</h1>
        <p className="mt-2 text-ink-2">For {account.email}.</p>
      </div>
      {error && (
        <p className="rounded-md bg-wrong-wash px-4 py-3" role="alert">
          {error}
        </p>
      )}
      <form onSubmit={submit} className="space-y-4">
        <PasswordField id="pw" label="New password" value={password} onChange={setPassword} autoComplete="new-password" hint={password ? problem ?? "Looks good." : "At least 8 characters."} />
        <PasswordField id="pw2" label="Type it again" value={again} onChange={setAgain} autoComplete="new-password" hint={again && again !== password ? "These don't match yet." : null} />
        <button type="submit" className="btn btn-primary w-full justify-center" disabled={busy || !!problem || password !== again}>
          {busy ? "Saving..." : "Save password"}
        </button>
      </form>
    </section>
  );
}
