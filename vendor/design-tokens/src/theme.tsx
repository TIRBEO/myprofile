"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type TirbeoTheme = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

export const THEME_STORAGE_KEY = "tirbeo-theme";

export interface TirbeoThemeContext {
  theme: TirbeoTheme;
  resolved: ResolvedTheme;
  setTheme: (theme: TirbeoTheme) => void;
  toggle: () => void;
}

const ThemeContext = createContext<TirbeoThemeContext | null>(null);

function systemTheme(): ResolvedTheme {
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function readStored(key: string, fallback: TirbeoTheme): TirbeoTheme {
  if (typeof window === "undefined") return fallback;
  const value = window.localStorage.getItem(key);
  return value === "dark" || value === "light" || value === "system" ? value : fallback;
}

export interface TirbeoProviderProps {
  children: ReactNode;
  theme?: TirbeoTheme;
  accentColor?: string;
  fontFamily?: string;
  radius?: string;
  storageKey?: string;
}

export function TirbeoProvider({
  children,
  theme: initialTheme = "system",
  accentColor,
  fontFamily,
  radius,
  storageKey = THEME_STORAGE_KEY,
}: TirbeoProviderProps) {
  const [theme, setThemeState] = useState<TirbeoTheme>(() =>
    readStored(storageKey, initialTheme),
  );
  const [system, setSystem] = useState<ResolvedTheme>(() => systemTheme());

  const resolved: ResolvedTheme = theme === "system" ? system : theme;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setSystem(mq.matches ? "light" : "dark");
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    root.setAttribute("data-theme", resolved);
    root.style.colorScheme = resolved;
    if (accentColor) {
      root.style.setProperty("--accent", accentColor);
      root.style.setProperty("--focus-ring", accentColor);
      root.style.setProperty("--ig", accentColor);
    }
    if (fontFamily) root.style.setProperty("--stack-sans", fontFamily);
    if (radius) root.style.setProperty("--radius", radius);
  }, [resolved, accentColor, fontFamily, radius]);

  const setTheme = useCallback(
    (next: TirbeoTheme) => {
      setThemeState(next);
      try {
        window.localStorage.setItem(storageKey, next);
      } catch {
        return;
      }
    },
    [storageKey],
  );

  const toggle = useCallback(() => {
    setTheme(resolved === "dark" ? "light" : "dark");
  }, [resolved, setTheme]);

  const value = useMemo<TirbeoThemeContext>(
    () => ({ theme, resolved, setTheme, toggle }),
    [theme, resolved, setTheme, toggle],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTirbeoTheme(): TirbeoThemeContext {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTirbeoTheme must be used within <TirbeoProvider>");
  return ctx;
}
