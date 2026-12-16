import type { ThemeMode } from "./types";

export function applyTheme(theme: string, mode: ThemeMode, percent: number): void {
  const root = document.documentElement;
  const previous = `${root.dataset.theme ?? ""}:${root.dataset.mode ?? ""}`;
  const next = `${theme}:${mode}`;
  if (root.dataset.theme && previous !== next) {
    root.classList.remove("theme-swap");
    window.requestAnimationFrame(() => root.classList.add("theme-swap"));
    window.setTimeout(() => root.classList.remove("theme-swap"), 220);
  }
  root.dataset.theme = theme;
  root.dataset.mode = mode;
  root.style.colorScheme = mode === "light" ? "light" : "dark";
  root.style.setProperty("--scale", String(percent / 100));
}
