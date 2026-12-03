"use client";
import { useEffect, useRef } from "react";
import { activeDelta } from "@/lib/engine/activity";
import { dateKey } from "@/lib/engine/rng";
import { addActiveMs } from "@/lib/engine/state";
import { updateLearner } from "@/lib/store";

/** Counts active practice time into today's log while `enabled`. */
export function useActiveTime(enabled: boolean) {
  const lastTick = useRef(Date.now());
  const lastInteraction = useRef(Date.now());
  const pending = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const mark = () => {
      lastInteraction.current = Date.now();
    };
    const events = ["keydown", "pointerdown", "pointermove", "wheel", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    lastTick.current = Date.now();
    const flush = () => {
      if (pending.current > 0) {
        const ms = pending.current;
        pending.current = 0;
        updateLearner((s) => addActiveMs(s, dateKey(), ms));
      }
    };
    const id = setInterval(() => {
      const now = Date.now();
      pending.current += activeDelta(now, lastTick.current, lastInteraction.current, document.visibilityState === "visible");
      lastTick.current = now;
      if (pending.current >= 15000) flush();
    }, 5000);
    const onHide = () => flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearInterval(id);
      events.forEach((e) => window.removeEventListener(e, mark));
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [enabled]);
}
