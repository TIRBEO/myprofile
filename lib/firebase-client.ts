"use client";

/* ═══════════════════════════════════════════════════════════════════
   Firebase browser bootstrap

   One app instance per tab, created only when a caller asks for it, so the
   Firebase SDK is not in the first bundle of any page that never uses it.
   The config is public by design (it ships in every Firebase web app); the
   *authority* to read a user's data comes from the short-lived custom token
   the brain mints in /api/notifications/realtime-token, never from these
   values.
   ═══════════════════════════════════════════════════════════════════ */

export type FirebaseWebConfig = {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  messagingSenderId?: string;
  appId?: string;
  vapidKey?: string;
  databaseURL?: string;
};

/** Public config from the build environment, or null when FCM is not set up. */
export function firebaseWebConfig(): FirebaseWebConfig | null {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!projectId || !apiKey) return null;
  return {
    apiKey,
    projectId,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || `${projectId}.firebaseapp.com`,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  };
}

/** True when the browser can receive push at all. */
export function pushSupported(): boolean {
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

type FirebaseModules = {
  app: import("firebase/app").FirebaseApp;
};

let appPromise: Promise<FirebaseModules | null> | null = null;

/**
 * Load the SDK and create (or reuse) the app. Returns null when the build has
 * no Firebase config, so callers can quietly keep the old paths.
 */
export async function getFirebaseApp(): Promise<FirebaseModules | null> {
  if (typeof window === "undefined") return null;
  const config = firebaseWebConfig();
  if (!config) return null;
  if (appPromise) return appPromise;

  appPromise = (async () => {
    try {
      const { initializeApp, getApps, getApp } = await import("firebase/app");
      const { apiKey, authDomain, projectId, messagingSenderId, appId, databaseURL } = config;
      const options = { apiKey, authDomain, projectId, messagingSenderId, appId, databaseURL };
      const app = getApps().length > 0 ? getApp() : initializeApp(options);
      return { app };
    } catch (err) {
      console.error("[firebase] init failed", err);
      appPromise = null;
      return null;
    }
  })();

  return appPromise;
}
