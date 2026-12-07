"use client";

/* ═══════════════════════════════════════════════════════════════════
   One revalidation contract

   The screens that show account-owned state — email preferences, cookie
   choices, account status, the signed-in shell — all answer the same
   question: "is what I'm showing still what the account holds?" Each used
   to grow its own focus listener, its own visibility listener and its own
   interval, which drifted: one screen refreshed every 30s, another only on
   focus, a third never. This is the one contract they share.

   Rules:
   • nothing runs while the tab is hidden (a background tab is not a
     reason to poll),
   • coming back to the tab and coming back online re-ask immediately,
   • a slow timer covers a tab left open and visible,
   • the handler owns its own errors — a failed revalidation must never
     replace what is already on screen.
   ═══════════════════════════════════════════════════════════════════ */

import { useEffect, useRef } from "react";

type Handler = () => void | Promise<void>;

export type RevalidateOptions = {
  /** How often a visible tab re-asks. Pass 0 to disable the timer. */
  intervalMs?: number;
  /** Pause the contract entirely (e.g. while a write is in the air). */
  enabled?: boolean;
};

export function useRevalidate(handler: Handler, options: RevalidateOptions = {}) {
  const { intervalMs = 45_000, enabled = true } = options;
  const latest = useRef(handler);
  latest.current = handler;

  useEffect(() => {
    if (!enabled) return;

    const run = () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      void latest.current();
    };

    const id = intervalMs > 0 ? window.setInterval(run, intervalMs) : null;
    const onVisibility = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", run);
    window.addEventListener("online", run);
    return () => {
      if (id !== null) window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
    };
  }, [enabled, intervalMs]);
}
