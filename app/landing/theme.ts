import { useSyncExternalStore } from "react";

/*
  The page's theme: light or dark, and one of four palettes. Both live as attributes on <html>, where
  theme.css reads them, and in localStorage. The server sends DEFAULT_THEME, and a saved choice replaces it.
*/

export const PALETTES = ["ink", "sky", "lagoon", "honey"] as const;
export const MODES = ["system", "light", "dark"] as const;
export type Palette = (typeof PALETTES)[number];
export type Mode = (typeof MODES)[number];

/** What a new visitor sees */
export const DEFAULT_THEME: { mode: Mode; palette: Palette } = { mode: "dark", palette: "ink" };

const KEY = "diffreel:theme";
const DARK = "(prefers-color-scheme: dark)";

/**
 * All the switching happens here, in a small script in <head>, and not in React. The browser opens the
 * panel by itself, so people can press a theme before React has started, and that press has to work. It
 * also means a saved theme is there before the first paint.
 */
export const THEME_SCRIPT = `(() => {
  const root = document.documentElement;
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("${KEY}")) || {}; } catch {}
  Object.assign(root.dataset, saved);

  // The browser's own bar follows the page
  const bar = () => document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.content = getComputedStyle(document.body).backgroundColor;
  });
  addEventListener("load", bar);
  matchMedia("${DARK}").addEventListener("change", bar);

  document.addEventListener("change", ({ target }) => {
    const key = { "theme-mode": "mode", "theme-palette": "palette" }[target.name];
    if (!key) return;
    // Every colour changes at once: without this, each element would fade at its own speed
    const still = document.createElement("style");
    still.textContent = "*,*::before,*::after{transition:none!important}";
    document.head.append(still);
    root.dataset[key] = saved[key] = target.value;
    // Private windows can refuse storage. The choice then lasts until the page closes
    try { localStorage.setItem("${KEY}", JSON.stringify(saved)); } catch {}
    bar();
    requestAnimationFrame(() => requestAnimationFrame(() => still.remove()));
  });

  // The panel opens with the current theme marked
  document.addEventListener("beforetoggle", ({ target }) => {
    if (target.id !== "theme-panel") return;
    const now = [root.dataset.mode, root.dataset.palette];
    for (const input of target.querySelectorAll("input")) input.checked = now.includes(input.value);
  }, true);
})()`;

const oneOf = <T extends string>(all: readonly T[], value: string | undefined, other: T): T =>
  all.find((one) => one === value) ?? other;

function read() {
  const { mode, palette } = document.documentElement.dataset;
  const chosen = oneOf(MODES, mode, DEFAULT_THEME.mode);
  const dark = chosen === "system" ? window.matchMedia(DARK).matches : chosen === "dark";
  return `${chosen} ${oneOf(PALETTES, palette, DEFAULT_THEME.palette)} ${dark ? "dark" : "light"}`;
}

function subscribe(changed: () => void) {
  const query = window.matchMedia(DARK);
  const root = new MutationObserver(changed);
  root.observe(document.documentElement, { attributeFilter: ["data-mode", "data-palette"] });
  query.addEventListener("change", changed);
  return () => {
    root.disconnect();
    query.removeEventListener("change", changed);
  };
}

/** `shown` is what is on screen now. Canvas effects need it, because they cannot read CSS colours. */
export function useTheme() {
  const [mode, palette, shown] = useSyncExternalStore(
    subscribe,
    read,
    () => `${DEFAULT_THEME.mode} ${DEFAULT_THEME.palette} dark`,
  ).split(" ") as [Mode, Palette, "light" | "dark"];
  return { mode, palette, shown };
}
