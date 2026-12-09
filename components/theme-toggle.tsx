"use client";

/* The same theme control the accounts header carries: one round button,
   three states, the same symbols, the same order and the same 44px target —
   it is the shared ThemeControl from @tirbeo/design-tokens. It reads and
   writes the shared `tirbeo:theme` key, so a choice made in either app is
   the choice the other one paints with. */

import { useEffect, useState } from "react";
import { Auto, LightMode, Moon } from "@tirbeo/design-tokens";
import { TIRBEO_THEME_CONTROL_SIZE, ThemeControl } from "@tirbeo/design-tokens/kit";

import { DEFAULT_THEME, applyTheme, readTheme, type ThemeId } from "@/lib/theme";

const ORDER: ThemeId[] = ["system", "light", "dark"];
const ICONS = { system: Auto, light: LightMode, dark: Moon };
const LABEL = { system: "Auto", dark: "Dark", light: "Light" };

/** `size` is the visible target in px; the glyph follows it. */
export function ThemeToggle({ size = TIRBEO_THEME_CONTROL_SIZE }: { size?: number } = {}) {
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

  const Icon = ICONS[theme];

  return (
    <ThemeControl
      size={size}
      label={`Theme: ${LABEL[theme]}. Click to change.`}
      icon={<Icon style={{ width: Math.round(size * 0.48), height: Math.round(size * 0.48) }} />}
      onClick={() => {
        const next = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
        applyTheme(next);
        setTheme(next);
      }}
    />
  );
}
