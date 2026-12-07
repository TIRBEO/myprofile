"use client";

import { useEffect } from "react";

import { SESSION_EXPIRED_EVENT } from "@/lib/profile";
import { redirectToLogin } from "@/lib/session";

/* ═══════════════════════════════════════════════════════════════════
   One listener for a dead session, on every screen.

   `lib/api` already recognises the answer that means "this cookie is no
   longer a session" and raises SESSION_EXPIRED_EVENT. Until now only the
   settings shell listened, and the shell is not mounted on `/support/*` — so
   a reader whose session had run out kept looking at the support screens
   until they reloaded. This mounts the listener at the root instead: one
   401 anywhere, and every page moves to sign-in the way the settings area
   already did.

   It renders nothing and never runs on the server.
   ═══════════════════════════════════════════════════════════════════ */

export function SessionGuard() {
  useEffect(() => {
    const leave = () => redirectToLogin();
    window.addEventListener(SESSION_EXPIRED_EVENT, leave);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, leave);
  }, []);
  return null;
}
