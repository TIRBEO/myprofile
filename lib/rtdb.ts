"use client";

/* ═══════════════════════════════════════════════════════════════════
   Realtime Database — one user's event path

   The brain writes each notification to
     /users/{uid}/lastEvent
   and the browser listens there. This is a fallback next to the WebSocket:
   it works when the socket is down or blocked, and it costs nothing on the
   free Spark plan.

   Reading needs proof of identity, so the flow is:
     1. GET /api/notifications/realtime-token  (session cookie → custom token)
     2. signInWithCustomToken                  (the client is now `uid`)
     3. onValue('users/{uid}/lastEvent')       (rules allow auth.uid === $uid)

   Database rules must contain, at minimum:
     "users": { "$uid": { ".read": "auth.uid === $uid" } }
   Without that rule the listener is denied, and this module reports it
   instead of failing silently.
   ═══════════════════════════════════════════════════════════════════ */

import { getFirebaseApp } from "./firebase-client";

export type UserRealtimeEvent = {
  type: string;
  payload: unknown;
  at: string;
};

export type RealtimeSubscription = {
  /** Stop listening and drop the anonymous session. */
  stop: () => void;
  /** The uid the listener is scoped to. */
  uid: string;
};

type TokenReply = {
  configured?: boolean;
  token?: string;
  uid?: string;
  databaseURL?: string;
  error?: string;
};

/**
 * Subscribe to the caller's own event path. Returns null when Firebase is not
 * configured, so a caller can keep the existing WebSocket path with no change.
 */
export async function subscribeToUserEvents(
  onEvent: (event: UserRealtimeEvent) => void,
  opts: { onError?: (reason: string) => void } = {},
): Promise<RealtimeSubscription | null> {
  if (typeof window === "undefined") return null;

  let reply: TokenReply | null = null;
  try {
    const res = await fetch("/api/notifications/realtime-token", {
      headers: { accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
    if (res.status === 503) return null;
    if (!res.ok) {
      opts.onError?.(`realtime token refused (${res.status})`);
      return null;
    }
    reply = (await res.json()) as TokenReply;
  } catch (err) {
    opts.onError?.(`realtime token unavailable: ${String(err)}`);
    return null;
  }

  if (!reply?.token || !reply.uid) return null;

  const firebaseApp = await getFirebaseApp();
  if (!firebaseApp) return null;

  try {
    const { getAuth, signInWithCustomToken, signOut } = await import("firebase/auth");
    const { getDatabase, ref, onValue } = await import("firebase/database");

    const auth = getAuth(firebaseApp.app);
    await signInWithCustomToken(auth, reply.token);

    const databaseUrl = reply.databaseURL || undefined;
    const db = getDatabase(firebaseApp.app, databaseUrl);
    const eventRef = ref(db, `users/${reply.uid}/lastEvent`);

    const unsubscribe = onValue(
      eventRef,
      (snapshot) => {
        const value = snapshot.val();
        if (!value) return;
        onEvent({
          type: typeof value.type === "string" ? value.type : "event",
          payload: value.payload ?? null,
          at: typeof value.at === "string" ? value.at : new Date().toISOString(),
        });
      },
      (error) => {
        opts.onError?.(`realtime listener stopped: ${error.message}`);
      },
    );

    return {
      uid: reply.uid,
      stop: () => {
        try {
          unsubscribe();
        } catch {
          /* already detached */
        }
        void signOut(auth).catch(() => {});
      },
    };
  } catch (err) {
    opts.onError?.(`realtime sign-in failed: ${String(err)}`);
    return null;
  }
}
