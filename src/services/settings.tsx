import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { applyTheme } from "../theme/apply";
import { DEFAULT_THEME_ID, DEFAULT_THEME_MODE, LEGACY_MODE_KEY, THEME_CACHE_KEY, themeFamilies } from "../theme/registry";
import { resolveSaved, resolveTheme } from "../theme/resolve";
import type { SavedTheme, ThemeDefinition, ThemeMode, ThemeSelection, ThemeVariant } from "../theme/types";
import { readJson, writeJson } from "./storage";

interface Settings extends ThemeSelection {
  percent: number;
}

interface SettingsApi extends Settings {
  families: ThemeDefinition[];
  family: ThemeDefinition;
  variant: ThemeVariant;
  setTheme: (theme: string) => void;
  setMode: (mode: ThemeMode) => void;
  setPercent: (percent: number) => void;
}

const SettingsContext = createContext<SettingsApi | null>(null);

function clamp(percent: number): number {
  const snapped = Math.round((percent - 80) / 5) * 5 + 80;
  return Math.min(150, Math.max(80, snapped));
}

function readCache(): ThemeSelection {
  try {
    const raw = localStorage.getItem(THEME_CACHE_KEY);
    if (raw) return resolveSaved(JSON.parse(raw) as SavedTheme);
    const legacy = localStorage.getItem(LEGACY_MODE_KEY);
    if (legacy) return resolveSaved(null, (JSON.parse(legacy) as { mode?: string }).mode);
  } catch {
    /* Ignore a broken cache and use the default theme. */
  }
  return { theme: DEFAULT_THEME_ID, mode: DEFAULT_THEME_MODE };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(() => ({ ...readCache(), percent: 100 }));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    Promise.all([
      readJson<SavedTheme | null>("ui-theme.json", null),
      readJson<{ mode?: string } | null>("ui-mode.json", null),
      readJson<{ percent?: number }>("ui-scale.json", {}),
    ]).then(([themeFile, legacyFile, scaleFile]) => {
      if (!live) return;
      const selection = resolveSaved(themeFile, legacyFile?.mode);
      setSettings({ ...selection, percent: clamp(scaleFile.percent ?? 100) });
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    applyTheme(settings.theme, settings.mode, settings.percent);
  }, [settings]);

  useEffect(() => {
    if (!ready) return;
    const payload = { selectedTheme: settings.theme, selectedMode: settings.mode };
    try {
      localStorage.setItem(THEME_CACHE_KEY, JSON.stringify(payload));
    } catch {
      /* The desktop file remains the source of truth when storage is blocked. */
    }
    const timer = window.setTimeout(() => {
      void writeJson("ui-theme.json", payload);
      void writeJson("ui-scale.json", { percent: settings.percent });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [settings, ready]);

  const api = useMemo<SettingsApi>(() => {
    const family = themeFamilies.find((item) => item.id === settings.theme) ?? themeFamilies[0];
    const variant = family.variants[settings.mode] ?? family.variants.dark;
    return {
      ...settings,
      families: themeFamilies,
      family,
      variant,
      setTheme: (theme) => setSettings((current) => ({ ...current, ...resolveTheme(theme, current.mode) })),
      setMode: (mode) => setSettings((current) => ({ ...current, ...resolveTheme(current.theme, mode) })),
      setPercent: (percent) => setSettings((current) => ({ ...current, percent: clamp(percent) })),
    };
  }, [settings]);

  return <SettingsContext.Provider value={api}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsApi {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("Settings are unavailable");
  return value;
}
