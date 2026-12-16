import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { themeFamilies } from "./registry";
import { modeFromLegacy, resolveSaved, resolveTheme } from "./resolve";
import type { ThemeDefinition } from "./types";

const classic: ThemeDefinition = {
  id: "classic",
  name: "Classic",
  defaultVariant: "dark",
  variants: {
    dark: { name: "Dark", concept: "Classic Dark" },
    light: { name: "Light", concept: "Classic Light" },
  },
};

const darkOnly: ThemeDefinition = {
  id: "sketch",
  name: "Sketch",
  defaultVariant: "dark",
  variants: {
    dark: { name: "Dark", concept: "Sketch Dark" },
  },
};

describe("theme resolution", () => {
  it("starts on Premium Dark", () => {
    expect(resolveSaved(null)).toEqual({ theme: "premium", mode: "dark" });
    expect(themeFamilies[0].defaultVariant).toBe("dark");
    expect(themeFamilies.map((family) => family.id)).toEqual(["premium"]);
  });

  it("keeps an explicit light choice and ignores the operating system", () => {
    expect(resolveSaved({ selectedTheme: "premium", selectedMode: "light" })).toEqual({
      theme: "premium",
      mode: "light",
    });
  });

  it("migrates the previous flat mode list toward Premium", () => {
    expect(modeFromLegacy("light")).toBe("light");
    expect(modeFromLegacy("dusk")).toBe("dark");
    expect(modeFromLegacy("dark")).toBe("dark");
    expect(resolveSaved(null, "light")).toEqual({ theme: "premium", mode: "light" });
    expect(resolveSaved(null, "dusk")).toEqual({ theme: "premium", mode: "dark" });
    expect(resolveSaved(null, "nope")).toEqual({ theme: "premium", mode: "dark" });
  });

  it("falls back when a saved family or mode is no longer available", () => {
    expect(resolveSaved({ selectedTheme: "retired", selectedMode: "light" })).toEqual({
      theme: "premium",
      mode: "dark",
    });
    expect(resolveSaved({ selectedTheme: "premium", selectedMode: "sepia" })).toEqual({
      theme: "premium",
      mode: "dark",
    });
    expect(resolveTheme("classic", "light", [classic, ...themeFamilies])).toEqual({
      theme: "classic",
      mode: "light",
    });
    expect(resolveTheme("sketch", "light", [darkOnly])).toEqual({ theme: "sketch", mode: "dark" });
  });
});

function channel(hex: string, index: number): number {
  const value = parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrast(foreground: string, background: string): number {
  const lum = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
  const light = Math.max(lum(foreground), lum(background));
  const dark = Math.min(lum(foreground), lum(background));
  return (light + 0.05) / (dark + 0.05);
}

function token(css: string, name: string): string {
  const match = css.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!match) throw new Error(`Missing ${name}`);
  return match[1];
}

describe("premium contrast", () => {
  for (const name of ["dark", "light"] as const) {
    const css = readFileSync(`src/theme/premium/${name}.css`, "utf8");
    it(`keeps readable text in premium ${name}`, () => {
      const pairs: Array<[string, string]> = [
        ["--text-primary", "--background"],
        ["--text-primary", "--surface"],
        ["--text-muted", "--background"],
        ["--text-muted", "--surface"],
        ["--text-muted", "--card-background"],
        ["--sidebar-text", "--sidebar-background"],
        ["--sidebar-muted", "--sidebar-background"],
        ["--on-accent", "--accent"],
        ["--accent-text", "--background"],
        ["--hero-text", "--background"],
      ];
      for (const [foreground, background] of pairs) {
        expect(contrast(token(css, foreground), token(css, background)), `${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
