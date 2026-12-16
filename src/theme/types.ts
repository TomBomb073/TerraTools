export type ThemeMode = "dark" | "light";

/** Optional artwork. Components must stay readable when these are absent. */
export interface ThemeAssets {
  hero?: string;
  background?: string;
  texture?: string;
}

export interface ThemeVariant {
  name: string;
  concept: string;
  assets?: ThemeAssets;
}

/**
 * A theme family is one personality with a dark variant and a light variant.
 * Dark is the primary variant. Tokens live in CSS, not in this object, so
 * components never branch on family or mode.
 */
export interface ThemeDefinition {
  id: string;
  name: string;
  defaultVariant: ThemeMode;
  variants: Partial<Record<ThemeMode, ThemeVariant>> & { dark: ThemeVariant };
}

export interface ThemeSelection {
  theme: string;
  mode: ThemeMode;
}

export interface SavedTheme {
  selectedTheme?: string;
  selectedMode?: string;
  theme?: string;
  mode?: string;
}
