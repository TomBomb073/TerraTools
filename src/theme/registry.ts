import type { ThemeDefinition } from "./types";

/**
 * Register a theme family:
 * 1. Add src/theme/<id>/family.css for shared geometry (radius, type).
 * 2. Add src/theme/<id>/dark.css and light.css. Both must set the same
 *    semantic custom properties as premium (background, surface, text, accent,
 *    sidebar, hero, gradients).
 * 3. Import those stylesheets from src/styles/global.css.
 * 4. Append the family to themeFamilies. Settings shows a theme menu once
 *    more than one family exists.
 *
 * Contrast for every variant:
 * - Primary, secondary, and muted text on background, surface, and cards: 4.5:1.
 * - Sidebar text and sidebar muted text on the sidebar: 4.5:1.
 * - Text on accent fills (on-accent over accent): 4.5:1.
 * - Accent text on the page background: 4.5:1. On a light surface, do not use
 *   the gold swatch itself for small text; set accent-text to a darker gold.
 * - Focus ring against the adjacent surface: 3:1.
 * Decoration must not be required for any of the above.
 */
export const themeFamilies: ThemeDefinition[] = [
  {
    id: "premium",
    name: "Premium",
    defaultVariant: "dark",
    variants: {
      dark: {
        name: "Dark",
        concept: "Concept 4 — Premium Dark",
      },
      light: {
        name: "Light",
        concept: "Concept 3 — Soft Dashboard",
      },
    },
  },
];

export const DEFAULT_THEME_ID = "premium";
export const DEFAULT_THEME_MODE = "dark" as const;
export const THEME_CACHE_KEY = "terratools:ui-theme.json";
export const LEGACY_MODE_KEY = "terratools:ui-mode.json";
