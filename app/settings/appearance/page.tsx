"use client";
import { useEffect, useState } from "react";

import { Dropdown } from "@/components/dropdown";
import { SettingsPage } from "@/components/settings-shell";
import { trackEvent } from "@/lib/telemetry";
import { THEMES, ThemeId, applyTheme, readTheme } from "@/lib/theme";

/* ═══════════════════════════════════════════════════════════════════
   Appearance — one theme choice in the shared accounts-style dropdown,
   applied at once.

   The tick reads the *stored preference*, not the resolved palette: with
   "System" selected, <html data-theme> says light or dark, and matching
   on that would tick the wrong option. A MutationObserver on data-theme
   re-reads the preference so the choice stays honest when the device's
   own mode flips while the page is open.
   ═══════════════════════════════════════════════════════════════════ */

export default function AppearancePage() {
  const [pref, setPref] = useState<ThemeId | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const refresh = () => setPref(readTheme());
    const onScheme = () => refresh();
    refresh();
    mq.addEventListener("change", onScheme);
    const watch = new MutationObserver(refresh);
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      mq.removeEventListener("change", onScheme);
      watch.disconnect();
    };
  }, []);

  const options = THEMES.map((d) => ({ value: d.id, label: d.label }));
  const currentDef = THEMES.find((d) => d.id === pref) ?? null;

  function pick(id: ThemeId) {
    applyTheme(id);
    trackEvent("settings.theme_changed", { metadata: { theme: id } });
  }

  return (
    <SettingsPage title="Appearance" wide>
      <div className="ep-form">
        <section>
          <h2 className="text-title2 font-semibold tracking-[-0.02em] text-fg">Theme</h2>
          <p className="mt-1.5 max-w-[62ch] text-callout leading-[1.5] text-text-3">
            Pick a palette. It applies to this device at once. Every device keeps its own pick.
          </p>

          <div className="mt-6 w-full max-w-[420px]">
            <span className="tb-label">Colour theme</span>
            <Dropdown
              label="Colour theme"
              placeholder="Choose a theme"
              options={options}
              value={pref ?? ""}
              size="lg"
              onSelect={(v) => pick(v as ThemeId)}
            />
            <p className="tb-hint">
              {currentDef?.description ?? "Dark is a charcoal canvas; Light is a pale grey one."}
            </p>
          </div>
        </section>
      </div>
    </SettingsPage>
  );
}
