"use client";

/* The same theme control the accounts app carries in its header: one round
   button, three states, the same symbols and the same order. It reads and
   writes the shared `tirbeo:theme` key, so a choice made in either app is the
   choice the other one paints with. */

import { useEffect, useState } from "react";
import { Auto, LightMode, Moon } from "@tirbeo/design-tokens";

import { haptic } from "@/lib/haptics";
import { DEFAULT_THEME, applyTheme, readTheme, type ThemeId } from "@/lib/theme";

const ORDER: ThemeId[] = ["system", "light", "dark"];
const ICON = { system: Auto, light: LightMode, dark: Moon };
const LABEL = { system: "Auto", dark: "Dark", light: "Light" };

/** `size` is the visible target in px; the glyph follows it, so the control
 *  keeps the same optical weight wherever it is placed — a quiet 40px in the
 *  settings rail, a larger one on the support screens. */
export function ThemeToggle({ size = 40 }: { size?: number } = {}) {
  const [theme, setTheme] = useState<ThemeId>(DEFAULT_THEME);

  useEffect(() => {
    setTheme(readTheme());
    /* Another tab, or another Tirbeo app on this origin, may write the key. */
    const onStorage = (event: StorageEvent) => {
      if (event.key === "tirbeo:theme" || event.key === "tirbeo:theme:local") {
        setTheme(readTheme());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function cycle() {
    const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    applyTheme(next);
    setTheme(next);
  }

  const Icon = ICON[theme];

  return (
    <button
      type="button"
      onClick={() => {
        haptic("light");
        cycle();
      }}
      aria-label={`Theme: ${LABEL[theme]}. Click to change.`}
      title={`Theme: ${LABEL[theme]}`}
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full text-muted outline-none transition-colors hover:bg-hover hover:text-fg active:bg-field-focus"
    >
      <Icon style={{ width: Math.round(size * 0.48), height: Math.round(size * 0.48) }} />
    </button>
  );
}
