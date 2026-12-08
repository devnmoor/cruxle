"use client";
/**
 * Account sync. Progress stays local-first (it works offline and signed out);
 * when the learner is signed in, it's mirrored to one row in `learner_state`.
 *
 *   on sign-in, on returning to the tab, and a few seconds after any change:
 *     1. ask for the saved copy's updated_at (cheap)
 *     2. if it changed since we last saw it, download it and merge it in
 *     3. upload this copy if anything is new
 *
 * Merging (src/lib/engine/merge.ts) means two devices can't erase each other's work.
 * Signed baseline/final receipts are also sent to /api/results, which verifies them
 * before storing the score.
 */
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { isEmptyLearner, mergeLearners } from "@/lib/engine/merge";
import { createLearner, migrate, type LearnerState } from "@/lib/engine/state";
import { getLearner, onLearnerChange, replaceLearner, updateLearner } from "@/lib/store";
import { getSupabase } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";

export type SyncStatus = "off" | "loading" | "signed-out" | "syncing" | "synced" | "offline" | "error";

export interface AccountState {
  status: SyncStatus;
  email: string | null;
  name: string | null;
  /** How the account signs in: "email" (password or link), "google", "github". */
  providers: string[];
  createdAt: string | null;
  lastSyncedAt: number | null;
  error: string | null;
}

let account: AccountState = { status: supabaseConfigured ? "loading" : "off", email: null, name: null, providers: [], createdAt: null, lastSyncedAt: null, error: null };
const listeners = new Set<() => void>();
function set(patch: Partial<AccountState>) {
  account = { ...account, ...patch };
  listeners.forEach((l) => l());
}

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => account,
    () => account,
  );
}

let user: User | null = null;
let remoteSeenAt: string | null = null; // updated_at of the saved copy we last merged or wrote
let pushedLocalAt: string | null = null; // local updatedAt we last uploaded
let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | null = null;
const sentReceipts = new Set<string>();

const DEBOUNCE_MS = 6000;

async function syncOnce(sb: SupabaseClient, force = false) {
  if (!user) return;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    set({ status: "offline" });
    return;
  }
  set({ status: "syncing", error: null });
  const uid = user.id;

  if (!force) {
    const head = await sb.from("learner_state").select("updated_at").eq("user_id", uid).maybeSingle();
    if (head.error) throw head.error;
    if (head.data && head.data.updated_at !== remoteSeenAt) {
      const full = await sb.from("learner_state").select("state, updated_at").eq("user_id", uid).single();
      if (full.error) throw full.error;
      const remote = migrate(full.data.state);
      if (remote) {
        const local = getLearner();
        const merged = mergeLearners(local, remote);
        replaceLearner(merged);
        // If the merge added nothing to the saved copy, there's nothing to upload.
        if (JSON.stringify(merged) === JSON.stringify(remote)) pushedLocalAt = merged.updatedAt ?? null;
      }
      remoteSeenAt = full.data.updated_at;
    }
  }

  const local = getLearner();
  const changed = force || (local.updatedAt ?? null) !== pushedLocalAt;
  // Don't create an account copy from a browser that has never practiced.
  if (changed && !(remoteSeenAt === null && isEmptyLearner(local) && !force)) {
    const up = await sb.from("learner_state").upsert({ user_id: uid, state: local }, { onConflict: "user_id" }).select("updated_at").single();
    if (up.error) throw up.error;
    remoteSeenAt = up.data.updated_at;
    pushedLocalAt = local.updatedAt ?? null;
  }
  void sendReceipts(local);
  set({ status: "synced", lastSyncedAt: Date.now() });
}

/** Runs a sync now (coalescing overlapping requests). */
export function syncNow(force = false): Promise<void> {
  const sb = getSupabase();
  if (!sb || !user) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = syncOnce(sb, force)
    .catch((e: { message?: string }) => {
      set({ status: navigator.onLine === false ? "offline" : "error", error: e?.message ?? "Couldn't reach your account." });
    })
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        void syncNow();
      }
    });
  return running;
}

function schedule() {
  if (!user) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), DEBOUNCE_MS);
}

async function sendReceipts(s: LearnerState) {
  const items: { kind: "baseline" | "final"; receipt?: string }[] = [
    { kind: "baseline", receipt: s.program.baseline?.receipt },
    { kind: "final", receipt: s.program.final?.receipt },
  ];
  for (const { kind, receipt } of items) {
    if (!receipt || sentReceipts.has(receipt)) continue;
    sentReceipts.add(receipt);
    try {
      await fetch("/api/results", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, receipt }) });
    } catch {
      sentReceipts.delete(receipt); // retry on the next sync
    }
  }
}

function userFields(u: User): Pick<AccountState, "email" | "name" | "providers" | "createdAt"> {
  const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta.display_name, meta.full_name, meta.name, meta.user_name].find((x) => typeof x === "string" && x.trim()) as string | undefined;
  const providers = [...new Set([...(u.identities ?? []).map((i) => i.provider), ...((u.app_metadata?.providers as string[] | undefined) ?? [])])];
  return { email: u.email ?? null, name: name?.trim() ?? null, providers, createdAt: u.created_at ?? null };
}

/** Re-reads the signed-in user (after a name or password change). */
export async function refreshUser() {
  const sb = getSupabase();
  if (!sb) return;
  const { data } = await sb.auth.getUser();
  if (data.user) {
    user = data.user;
    set(userFields(data.user));
  }
}

let started = false;

/** Called once, from the root layout. Does nothing when accounts aren't configured. */
export function startSync() {
  const sb = getSupabase();
  if (!sb || started) return;
  started = true;

  sb.auth.onAuthStateChange((event, session) => {
    const next = session?.user ?? null;
    const switched = next?.id !== user?.id;
    user = next;
    if (!next) {
      remoteSeenAt = null;
      pushedLocalAt = null;
      set({ status: "signed-out", email: null, name: null, providers: [], createdAt: null, lastSyncedAt: null });
      return;
    }
    set(userFields(next));
    // Keep the learner's display name in their progress too, so it shows offline.
    const name = userFields(next).name;
    if (name && getLearner().profile.name !== name && !getLearner().profile.name) {
      updateLearner((st) => ({ ...st, profile: { ...st.profile, name } }));
    }
    if (switched || event === "SIGNED_IN") {
      remoteSeenAt = null;
      pushedLocalAt = null;
      // Supabase advises against awaiting other calls inside this callback.
      setTimeout(() => void syncNow(), 0);
    }
  });

  onLearnerChange(schedule);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void syncNow();
    else if (timer) {
      clearTimeout(timer);
      void syncNow();
    }
  });
  window.addEventListener("online", () => void syncNow());
}

export async function signOut() {
  const sb = getSupabase();
  if (!sb) return;
  await syncNow();
  await sb.auth.signOut();
}

/** Erase progress here and in the account (otherwise the next sync would bring it back). */
export async function eraseEverywhere() {
  const now = new Date().toISOString();
  replaceLearner({ ...createLearner(new Date()), updatedAt: now, resetAt: now });
  if (user) await syncNow(true);
}
