"use client";

/* ═══════════════════════════════════════════════════════════════════
   Data usage and cookie choices, from the account service

   These four toggles used to live in this browser only (the localStorage
   bag), which meant the answer you gave on a laptop was nobody's answer
   on a phone. The brain now owns the single truth —
   features/preferences/dataUsage.ts, stored under the account's privacy
   blob — and every read and write here goes to `/api/preferences/data-
   usage`. The PUT answers with the full merged set, so the screen settles
   on what the account actually holds, including the rule it enforces:
   marketing cookies cannot stay on once analytics cookies are off.

   Reads are shared and briefly cached, exactly like the email preferences
   next door: the settings hub, a pull-to-refresh and a page mount used to
   each ask the same question, and every remount blanked the switches while
   it re-asked. One answer is handed to every reader, and `peek` lets a page
   paint the last known answer before revalidating.
   ═══════════════════════════════════════════════════════════════════ */

import { apiJson } from "@/lib/api";

export type DataUsagePrefs = {
  personalised: boolean;
  shareWithPartners: boolean;
  analyticsCookies: boolean;
  marketingCookies: boolean;
};

/** How long an answer stays good enough to hand out without a round trip. */
const SHARED_READ_MS = 10_000;

let cached: DataUsagePrefs | null = null;
let cachedAt = 0;
let inFlight: Promise<DataUsagePrefs> | null = null;

/** The account's merged reply, minus the envelope's `ok` field. */
function adopt(raw: DataUsagePrefs & { ok?: boolean }): DataUsagePrefs {
  cached = {
    personalised: raw.personalised,
    shareWithPartners: raw.shareWithPartners,
    analyticsCookies: raw.analyticsCookies,
    marketingCookies: raw.marketingCookies,
  };
  cachedAt = Date.now();
  return cached;
}

/** The last answer the account gave, for a first paint that doesn't blink.
    `null` until the account has answered once — never a guessed default. */
export function peekDataUsage(): DataUsagePrefs | null {
  return cached;
}

/**
 * Read the account's choices. Concurrent callers share one request, and an
 * answer that landed less than `SHARED_READ_MS` ago is reused unless the
 * caller says `refresh` — which is what a pull-to-refresh means.
 */
export function readDataUsage(opts: { refresh?: boolean } = {}): Promise<DataUsagePrefs> {
  if (inFlight) return inFlight;
  if (!opts.refresh && cached && Date.now() - cachedAt < SHARED_READ_MS) {
    return Promise.resolve(cached);
  }
  const request = apiJson<DataUsagePrefs & { ok?: boolean }>("/api/preferences/data-usage").then(
    (prefs) => {
      if (inFlight === request) inFlight = null;
      return adopt(prefs);
    },
    (err) => {
      // A failed read leaves nothing behind, so the next mount tries again.
      if (inFlight === request) inFlight = null;
      throw err;
    },
  );
  inFlight = request;
  return request;
}

/** Writes a patch and returns the account's FULL merged choices, so the
    caller can adopt the server's answer instead of guessing at it. */
export function saveDataUsage(patch: Partial<DataUsagePrefs>): Promise<DataUsagePrefs> {
  return apiJson<DataUsagePrefs & { ok?: boolean }>("/api/preferences/data-usage", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch),
  }).then(adopt);
}
