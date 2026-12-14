"use client";

/* ═══════════════════════════════════════════════════════════════════
   FCM push on this device

   Three steps, in this order, because each one can fail for its own reason:
     1. ask the brain whether FCM exists (it returns the public web config),
     2. register the service worker and get a device token from Firebase,
     3. post the token to the brain, which stores it against the account.

   The account's push switch is still the gate on the server: registering a
   token never turns push on by itself, and the brain refuses a token while
   push is off in settings.
   ═══════════════════════════════════════════════════════════════════ */

import { firebaseWebConfig, getFirebaseApp, pushSupported } from "./firebase-client";

const SW_PATH = "/firebase-messaging-sw.js";

export type PushState =
  | "unsupported"
  | "not_configured"
  | "denied"
  | "granted"
  | "subscribed"
  | "error";

export type PushResult = { state: PushState; message: string; token?: string };

type ServerInfo = {
  configured?: boolean;
  fcm?: {
    apiKey: string;
    projectId: string;
    authDomain?: string;
    messagingSenderId?: string;
    appId?: string;
    vapidKey?: string;
  } | null;
};

async function readServerInfo(): Promise<ServerInfo | null> {
  try {
    const res = await fetch("/api/notifications/push/subscribe", {
      headers: { accept: "application/json" },
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerInfo;
  } catch {
    return null;
  }
}

/** Ask the browser for permission without registering anything. */
export async function requestPushPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "granted" || Notification.permission === "denied") {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

/**
 * Turn on push for this browser. Safe to call when FCM is not configured: it
 * reports `not_configured` and leaves the old web-push path alone.
 */
export async function enablePush(): Promise<PushResult> {
  if (!pushSupported()) {
    return { state: "unsupported", message: "This browser cannot receive push notifications." };
  }

  const info = await readServerInfo();
  if (!info?.fcm) {
    return { state: "not_configured", message: "Push is not set up for this service yet." };
  }

  const permission = await requestPushPermission();
  if (permission === "denied") {
    return {
      state: "denied",
      message: "Notifications are blocked for this site. Allow them in your browser settings, then try again.",
    };
  }
  if (permission !== "granted") {
    return { state: "denied", message: "Permission was not given, so nothing was turned on." };
  }

  const firebaseApp = await getFirebaseApp();
  if (!firebaseApp) {
    return { state: "not_configured", message: "Push is not set up in this app build." };
  }

  try {
    // The worker needs the same config. Passing it in the query string means
    // one static file serves every environment.
    const config = { ...info.fcm, databaseURL: firebaseWebConfig()?.databaseURL };
    const registration = await navigator.serviceWorker.register(
      `${SW_PATH}?config=${encodeURIComponent(JSON.stringify(config))}`,
    );

    const { getMessaging, getToken, isSupported } = await import("firebase/messaging");
    if (!(await isSupported().catch(() => false))) {
      return { state: "unsupported", message: "This browser cannot receive push notifications." };
    }

    const messaging = getMessaging(firebaseApp.app);
    const token = await getToken(messaging, {
      vapidKey: info.fcm.vapidKey,
      serviceWorkerRegistration: registration,
    });
    if (!token) {
      return { state: "error", message: "Firebase returned no device token." };
    }

    const saved = await fetch("/api/notifications/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json", accept: "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({ fcmToken: token }),
    });

    if (!saved.ok) {
      const detail = await saved.json().catch(() => ({}));
      return {
        state: "error",
        message:
          saved.status === 403
            ? "Push is turned off in your notification settings. Turn it on first."
            : detail?.error || "The account would not store this device.",
        token,
      };
    }

    return { state: "subscribed", message: "Push is on for this device.", token };
  } catch (err) {
    console.error("[fcm] enable failed", err);
    return { state: "error", message: "Push could not be turned on for this device." };
  }
}

/** Turn push off for this browser and forget the token on the server. */
export async function disablePush(): Promise<PushResult> {
  const firebaseApp = await getFirebaseApp();
  try {
    if (firebaseApp) {
      const { getMessaging, deleteToken } = await import("firebase/messaging");
      const token = await deleteToken(getMessaging(firebaseApp.app));
      if (token) {
        await fetch("/api/notifications/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ endpoint: `fcm:${token}` }),
        });
      }
    }
    return { state: "granted", message: "Push is off for this device." };
  } catch (err) {
    console.error("[fcm] disable failed", err);
    return { state: "error", message: "Push could not be turned off for this device." };
  }
}

/** Just report what the device currently allows. No network writes. */
export async function pushStatus(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  const info = await readServerInfo();
  if (!info?.fcm) return "not_configured";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted") return "granted";
  try {
    const registration = await navigator.serviceWorker.getRegistration(SW_PATH);
    if (!registration) return "granted";
    const subscription = await registration.pushManager.getSubscription();
    return subscription ? "subscribed" : "granted";
  } catch {
    return "error";
  }
}
