"use client";

import { useEffect } from "react";

/** Put the screen's own name in the tab, because the root layout's template
    can only name the app. Every settings page is a client component, so it
    cannot export `metadata`; this is the one line that gives each of them a
    real title instead of "Tirbeo — Your account" on all twenty.

    The value is the already-translated label. It is restored on unmount so a
    page with no title (a statement screen mid-swap) cannot inherit the last
    screen's word. */
export function useDocumentTitle(title: string | undefined | null) {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = title.includes("Tirbeo") ? title : `${title} · Tirbeo`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
