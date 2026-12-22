"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { initials } from "@/lib/auth";
import { inputCls, NotConfigured } from "@/components/AuthBits";
import { mistakeLog } from "@/lib/engine/mistakes";
import { dateKey } from "@/lib/engine/rng";
import { exportLearner, resetLearner, updateLearner, useLearner } from "@/lib/store";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";
import { refreshUser, signOut, syncNow, useAccount } from "@/lib/sync";
import { paymentsOn, SUPPORT_EMAIL } from "@/lib/plan";
import { useAccess } from "@/lib/useAccess";

const PROVIDER: Record<string, string> = { email: "Email", google: "Google", github: "GitHub" };

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="sheet-plain space-y-3 px-5 py-5">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

export function AccountClient() {
  const a = useAccount();
  const learner = useLearner();
  const access = useAccess();
  const router = useRouter();
  const [name, setName] = useState<string | null>(null);
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const [confirm, setConfirm] = useState("");
  const [eraseLocal, setEraseLocal] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const counts = useMemo(
    () => ({
      sessions: Object.values(learner.days).filter((d) => d.sessionDone).length,
      mistakes: mistakeLog(learner).length,
      notebook: learner.notebook.filter((e) => !e.deletedAt).length,
      dailies: Object.keys(learner.daily).length,
    }),
    [learner],
  );

  if (!supabaseConfigured) return <NotConfigured />;
  if (a.status === "loading") return null;
  if (!a.email) {
    return (
      <section className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight">Your account</h1>
        <p className="text-ink-2">You're not logged in. Everything you do is saved in this browser; an account keeps it on every device.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/signup?next=/account" className="btn btn-primary">
            Sign up
          </Link>
          <Link href="/login?next=/account" className="btn btn-quiet">
            Log in
          </Link>
        </div>
      </section>
    );
  }

  const shownName = name ?? a.name ?? "";

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const v = shownName.trim();
    if (!v || v.length > 40) {
      setNameMsg("Use 1 to 40 characters.");
      return;
    }
    const { error } = await getSupabase()!.auth.updateUser({ data: { display_name: v } });
    if (error) {
      setNameMsg(error.message);
      return;
    }
    updateLearner((s) => ({ ...s, profile: { ...s.profile, name: v } }));
    await refreshUser();
    setName(null);
    setNameMsg("Saved.");
  }

  function download() {
    const blob = new Blob([exportLearner()], { type: "application/json" });
    const el = document.createElement("a");
    el.href = URL.createObjectURL(blob);
    el.download = `cruxle-my-data-${dateKey()}.json`;
    el.click();
    URL.revokeObjectURL(el.href);
  }

  async function deleteAccount() {
    setDeleting(true);
    setDeleteError(null);
    const res = await fetch("/api/account/delete", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirm }) });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setDeleteError(body.error ?? "Couldn't delete the account.");
      setDeleting(false);
      return;
    }
    await getSupabase()!.auth.signOut().catch(() => undefined);
    if (eraseLocal) resetLearner();
    router.push("/");
  }

  const since = a.createdAt ? new Date(a.createdAt).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" }) : null;
  const status =
    a.status === "synced"
      ? `Saved to your account${a.lastSyncedAt ? ` at ${new Date(a.lastSyncedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}` : ""}.`
      : a.status === "syncing"
        ? "Saving..."
        : a.status === "offline"
          ? "Offline. Saved in this browser; it syncs when you're back online."
          : a.error
            ? `Couldn't sync: ${a.error}`
            : "";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ink text-xl font-bold text-white">{initials(a.name, a.email)}</span>
        <div className="min-w-0">
          <h1 className="truncate text-3xl font-extrabold tracking-tight">{a.name ?? "Your account"}</h1>
          <p className="truncate text-ink-2">
            {a.email}
            {since ? ` · member since ${since}` : ""}
          </p>
        </div>
      </div>

      <Section title="Profile">
        <form onSubmit={saveName} className="space-y-2">
          <label htmlFor="display-name" className="block font-semibold">
            Name
          </label>
          <div className="flex gap-2">
            <input id="display-name" value={shownName} onChange={(e) => setName(e.target.value)} className={`${inputCls} min-w-0 flex-1`} autoComplete="name" />
            <button type="submit" className="btn btn-primary" disabled={name === null || name.trim() === (a.name ?? "")}>
              Save
            </button>
          </div>
          {nameMsg && (
            <p className="text-sm text-ink-2" aria-live="polite">
              {nameMsg}
            </p>
          )}
        </form>
      </Section>

      {paymentsOn && !access.loading && (
        <Section title="Your plan">
          <p>
            {access.active && access.until
              ? `Sprint, until ${new Date(access.until).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}. It doesn't renew.`
              : access.purchased
                ? "Free plan. Your Sprint has ended, and your final test is still open to you."
                : "Free plan."}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            {!access.active && (
              <Link href="/pricing" className="btn btn-primary">
                See the Sprint
              </Link>
            )}
            {access.purchased && (
              <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold text-cobalt underline-offset-4 hover:underline">
                Help with a payment or refund
              </a>
            )}
          </div>
        </Section>
      )}

      <Section title="Logging in">
        <p>
          <span className="text-ink-2">Email:</span> {a.email}
        </p>
        <p>
          <span className="text-ink-2">Ways to log in:</span> {a.providers.length ? a.providers.map((p) => PROVIDER[p] ?? p).join(", ") : "Email"}
        </p>
        <Link href="/account/password" className="btn btn-quiet">
          {a.providers.includes("email") ? "Change password" : "Set a password"}
        </Link>
      </Section>

      <Section title="Your data">
        <p className="text-ink-2" aria-live="polite">
          {status}
        </p>
        <ul className="grid grid-cols-2 gap-2 text-[0.95rem] sm:grid-cols-4">
          {[
            [counts.sessions, "sessions"],
            [counts.dailies, "Daily Crux games"],
            [counts.mistakes, "questions in your mistake log"],
            [counts.notebook, "notebook entries"],
          ].map(([n, label]) => (
            <li key={label as string} className="rounded-md bg-paper px-3 py-2">
              <span className="block text-xl font-extrabold">{n}</span>
              {label}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-quiet" onClick={() => void syncNow()}>
            Sync now
          </button>
          <button type="button" className="btn btn-quiet" onClick={download}>
            Download my data
          </button>
        </div>
        <p className="text-sm text-ink-2">Your progress is yours: it's never sold or used for ads. The download is the same file you can import on the Progress page.</p>
      </Section>

      <div className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-quiet" onClick={async () => { await signOut(); router.push("/"); }}>
          Log out
        </button>
      </div>

      <section className="space-y-3 rounded-lg border-[1.5px] border-wrong/40 bg-white px-5 py-5">
        <h2 className="text-lg font-extrabold text-wrong">Delete account</h2>
        <p className="text-ink-2">
          This permanently deletes your account, the progress saved to it, and your baseline and final test results. It can't be undone, and it ends any Sprint you have left without a refund. Download your data first if you want a copy.
        </p>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={eraseLocal} onChange={(e) => setEraseLocal(e.target.checked)} className="h-4 w-4 accent-[var(--color-wrong)]" />
          Also erase the progress saved in this browser
        </label>
        <label htmlFor="confirm-delete" className="block font-semibold">
          Type DELETE to confirm
        </label>
        <div className="flex gap-2">
          <input id="confirm-delete" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={`${inputCls} min-w-0 flex-1`} autoComplete="off" />
          <button type="button" className="btn bg-wrong text-white hover:opacity-90" disabled={confirm !== "DELETE" || deleting} onClick={deleteAccount}>
            {deleting ? "Deleting..." : "Delete account"}
          </button>
        </div>
        {deleteError && (
          <p className="text-wrong" role="alert">
            {deleteError}
          </p>
        )}
      </section>
    </div>
  );
}
