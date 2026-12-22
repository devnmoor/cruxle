"use client";
/** The signed-in learner's access, asked once per account and again after a purchase. */
import { useEffect, useSyncExternalStore } from "react";
import { useAccount } from "@/lib/sync";
import { NO_ACCESS, type Access } from "./access";
import { paymentsOn } from "./plan";

export interface AccessState extends Access {
  loading: boolean;
}

const OPEN: AccessState = { active: true, purchased: true, until: null, loading: false };
const LOADING: AccessState = { ...NO_ACCESS, loading: true };
const FREE: AccessState = { ...NO_ACCESS, loading: false };

let current: AccessState = LOADING;
let loadedFor: string | null = null;
const listeners = new Set<() => void>();
function set(next: AccessState) {
  current = next;
  listeners.forEach((l) => l());
}

export async function refreshAccess(email: string): Promise<void> {
  loadedFor = email;
  try {
    const res = await fetch("/api/access", { cache: "no-store" });
    if (!res.ok) throw new Error(String(res.status));
    const access = (await res.json()) as Access;
    if (loadedFor === email) set({ ...access, loading: false });
  } catch {
    // Practice is local-first: a connection problem never locks someone out of what they paid for.
    if (loadedFor === email) {
      loadedFor = null;
      set(OPEN);
    }
  }
}

export function useAccess(): AccessState {
  const account = useAccount();
  const state = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => LOADING,
  );
  const email = account.email;
  useEffect(() => {
    if (!paymentsOn || !email || loadedFor === email) return;
    set(LOADING);
    void refreshAccess(email);
  }, [email]);
  if (!paymentsOn) return OPEN;
  if (account.status === "loading") return LOADING;
  if (!email) return FREE;
  return state;
}
