import { useSyncExternalStore } from "react";

/*
  Light or dark. It lives as an attribute on <html>, where theme.css reads it, and in localStorage.
  The server sends DEFAULT_THEME, and a saved choice replaces it.
*/

export type Theme = "light" | "dark";

/** What a new visitor sees */
export const DEFAULT_THEME: Theme = "dark";

const KEY = "diffreel:theme";

/**
 * The switching happens here, in a small script in <head>, and not in React. People can press the
 * button before React has started, and that press has to work. It also means a saved theme is there
 * before the first paint.
 */
export const THEME_SCRIPT = `(() => {
  const root = document.documentElement;
  try {
    const saved = localStorage.getItem("${KEY}");
    if (saved === "light" || saved === "dark") root.dataset.mode = saved;
  } catch {}

  // The browser's own bar follows the page
  const bar = () => document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.content = getComputedStyle(document.body).backgroundColor;
  });
  addEventListener("load", bar);

  document.addEventListener("click", ({ target }) => {
    if (!target.closest?.(".theme-btn")) return;
    // Every colour changes at once: without this, each element would fade at its own speed. The button's
    // own icon still turns
    const still = document.createElement("style");
    still.textContent = ":not(.theme-btn *),::before,::after{transition:none!important}";
    document.head.append(still);
    root.dataset.mode = root.dataset.mode === "dark" ? "light" : "dark";
    // Private windows can refuse storage. The choice then lasts until the page closes
    try { localStorage.setItem("${KEY}", root.dataset.mode); } catch {}
    bar();
    requestAnimationFrame(() => requestAnimationFrame(() => still.remove()));
  });
})()`;

const read = (): Theme => (document.documentElement.dataset.mode === "light" ? "light" : "dark");

function subscribe(changed: () => void) {
  const root = new MutationObserver(changed);
  root.observe(document.documentElement, { attributeFilter: ["data-mode"] });
  return () => root.disconnect();
}

/** What is on screen now. Canvas effects need it, because they cannot read CSS colours. */
export const useTheme = () => useSyncExternalStore(subscribe, read, () => DEFAULT_THEME);
