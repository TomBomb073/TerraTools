import { DEFAULT_THEME_ID, themeFamilies } from "./registry";
import type { SavedTheme, ThemeDefinition, ThemeMode, ThemeSelection } from "./types";

function isMode(value: string | undefined): value is ThemeMode {
  return value === "dark" || value === "light";
}

/** Older builds stored one flat mode. Only an explicit light choice stays light. */
export function modeFromLegacy(mode: string | undefined): ThemeMode {
  return mode === "light" ? "light" : "dark";
}

export function resolveTheme(
  themeId: string | undefined,
  mode: string | undefined,
  families: ThemeDefinition[] = themeFamilies,
): ThemeSelection {
  const fallback = families.find((family) => family.id === DEFAULT_THEME_ID) ?? families[0];
  const family = families.find((item) => item.id === themeId) ?? fallback;
  if (!family) return { theme: DEFAULT_THEME_ID, mode: "dark" };
  const preferred = isMode(mode) ? mode : family.defaultVariant;
  const resolved = family.variants[preferred] ? preferred : family.defaultVariant;
  const finalMode = family.variants[resolved] ? resolved : "dark";
  return { theme: family.id, mode: finalMode === "light" ? "light" : "dark" };
}

export function resolveSaved(saved: SavedTheme | null | undefined, legacyMode?: string): ThemeSelection {
  const themeId = saved?.selectedTheme || saved?.theme;
  const mode = saved?.selectedMode || saved?.mode;
  if (themeId && !themeFamilies.some((family) => family.id === themeId)) {
    return { theme: DEFAULT_THEME_ID, mode: "dark" };
  }
  if (themeId || mode) return resolveTheme(themeId, mode);
  if (legacyMode !== undefined) return resolveTheme(DEFAULT_THEME_ID, modeFromLegacy(legacyMode));
  return { theme: DEFAULT_THEME_ID, mode: "dark" };
}
