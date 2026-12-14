/* eslint-env serviceworker */
/* ═══════════════════════════════════════════════════════════════════
   Firebase Cloud Messaging service worker

   Lives at the site root because FCM requires that exact path. It is a
   classic worker (importScripts), not a module, because the compat SDKs
   are plain scripts.

   The Firebase config is passed by the page that registered this worker:
     /firebase-messaging-sw.js?config=<encoded json>
   That keeps one static file valid for every environment instead of
   rebuilding it per deploy.
   ═══════════════════════════════════════════════════════════════════ */

/* global firebase, clients, self, importScripts, URL */

importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

const DEFAULT_ICON = "/logo-white.webp";
const DEFAULT_URL = "/settings/notifications";

function readConfig() {
  try {
    const raw = new URL(self.location.href).searchParams.get("config");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

const config = readConfig();
if (config && config.projectId && config.apiKey) {
  firebase.initializeApp(config);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const note = payload.notification || {};
    const data = payload.data || {};
    self.registration.showNotification(note.title || "Tirbeo", {
      body: note.body || "",
      icon: note.image || DEFAULT_ICON,
      badge: "/favicon.ico",
      tag: data.tag || "tirbeo-notification",
      data: { url: data.url || DEFAULT_URL },
    });
  });
}

/* A click focuses an open tab on that page, or opens one. */
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || DEFAULT_URL;

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        try {
          const url = new URL(client.url);
          if (url.pathname === new URL(target, self.location.origin).pathname && "focus" in client) {
            return client.focus();
          }
        } catch {
          /* a malformed client URL is not worth failing the click for */
        }
      }
      return clients.openWindow(target);
    }),
  );
});
