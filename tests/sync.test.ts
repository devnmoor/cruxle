/**
 * Two "devices" (separate module instances and storage) syncing through one fake
 * account row. Checks that progress converges, nobody's work is lost, and erasing
 * on one device reaches the other.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AttemptRecord, LearnerState } from "@/lib/engine/state";

vi.mock("@/lib/supabase/config", () => ({ supabaseConfigured: true, SUPABASE_URL: "http://fake", SUPABASE_KEY: "fake" }));
vi.mock("@/lib/supabase/client", () => ({ getSupabase: () => (globalThis as unknown as { __sb: unknown }).__sb }));

type Row = { state: unknown; updated_at: string };
const db: { row: Row | null; uploads: number } = { row: null, uploads: 0 };
let tick = 0;

function fakeSupabase(userId: string) {
  return {
    auth: {
      onAuthStateChange(cb: (e: string, s: unknown) => void) {
        setTimeout(() => cb("SIGNED_IN", { user: { id: userId, email: "nora@example.com" } }), 0);
        return { data: { subscription: { unsubscribe() {} } } };
      },
      signOut: async () => ({ error: null }),
    },
    from() {
      let cols: string[] = [];
      const pick = () => (db.row ? Object.fromEntries(cols.map((c) => [c, db.row![c as keyof Row]])) : null);
      const q = {
        select(c: string) {
          cols = c.split(",").map((s) => s.trim());
          return q;
        },
        eq: () => q,
        maybeSingle: async () => ({ data: pick(), error: null }),
        single: async () => ({ data: pick(), error: null }),
        upsert(v: { state: unknown }) {
          db.row = { state: JSON.parse(JSON.stringify(v.state)), updated_at: new Date(Date.UTC(2026, 11, 3, 0, 0, ++tick)).toISOString() };
          db.uploads++;
          return q;
        },
      };
      return q;
    },
  };
}

function memoryWindow() {
  const m = new Map<string, string>();
  return {
    localStorage: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) },
    addEventListener() {},
    removeEventListener() {},
  };
}

/** Boots a fresh copy of the app's store + sync, as if on another device. */
async function device() {
  const win = memoryWindow();
  const sb = fakeSupabase("user-1");
  const g = globalThis as unknown as Record<string, unknown>;
  const activate = () => {
    g.window = win;
    g.__sb = sb;
    g.document = { addEventListener() {}, visibilityState: "visible" };
  };
  activate();
  vi.resetModules();
  const store = await import("@/lib/store");
  const sync = await import("@/lib/sync");
  const state = await import("@/lib/engine/state");
  sync.startSync();
  await new Promise((r) => setTimeout(r, 5)); // sign-in event and first sync
  await sync.syncNow();
  return {
    run: async <T>(fn: () => T | Promise<T>) => {
      activate();
      return fn();
    },
    attempt(id: string, at: string) {
      activate();
      const a: AttemptRecord = {
        id, problemId: "tp-pair-a", family: "tp-pair", pattern: "two_pointers", context: "session", startedAt: at, endedAt: at,
        toolVerdict: null, plan: "", hintsUsed: 0, runs: 1, submissions: 1, solved: true, testsPassed: 1, testsTotal: 1,
        mistake: null, mistakeSource: "none", reasons: [], timerOn: true, ms: 1,
      };
      store.updateLearner((s) => state.applyAttempt(s, a, new Date(at)));
    },
    ids: () => {
      activate();
      return store.getLearner().attempts.map((a) => a.id).sort();
    },
    sync: () => {
      activate();
      return sync.syncNow();
    },
    erase: () => {
      activate();
      return sync.eraseEverywhere();
    },
    learner: (): LearnerState => {
      activate();
      return store.getLearner();
    },
  };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("account sync between two devices", () => {
  it("converges without losing work done on either device", async () => {
    db.row = null;
    const laptop = await device();
    expect(db.row).toBeNull(); // a browser that never practiced doesn't create an account copy

    laptop.attempt("x", "2026-12-01T10:00:00.000Z");
    await laptop.sync();
    expect((db.row!.state as LearnerState).attempts.map((a) => a.id)).toEqual(["x"]);

    const phone = await device(); // signs in on a fresh browser: adopts the saved copy
    expect(phone.ids()).toEqual(["x"]);

    phone.attempt("y", "2026-12-01T11:00:00.000Z");
    await phone.sync();
    laptop.attempt("z", "2026-12-01T12:00:00.000Z"); // the laptop hasn't seen "y" yet
    await laptop.sync();
    expect(laptop.ids()).toEqual(["x", "y", "z"]);
    expect((db.row!.state as LearnerState).attempts.map((a) => a.id).sort()).toEqual(["x", "y", "z"]);

    await phone.sync();
    expect(phone.ids()).toEqual(["x", "y", "z"]);

    // Nothing new: no more uploads.
    const before = db.uploads;
    await phone.sync();
    await laptop.sync();
    expect(db.uploads).toBe(before);
  });

  it("erasing on one device erases on the other, keeping only later work", async () => {
    db.row = null;
    const laptop = await device();
    laptop.attempt("old", "2026-12-01T10:00:00.000Z");
    await laptop.sync();
    const phone = await device();
    expect(phone.ids()).toEqual(["old"]);

    await laptop.erase();
    expect(laptop.ids()).toEqual([]);
    await phone.sync();
    expect(phone.ids()).toEqual([]);
    expect(phone.learner().resetAt).toBeTruthy();

    phone.attempt("new", new Date(Date.now() + 1000).toISOString());
    await phone.sync();
    await laptop.sync();
    expect(laptop.ids()).toEqual(["new"]);
  });
});
