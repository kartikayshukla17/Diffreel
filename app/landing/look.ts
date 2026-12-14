import type { LookTokens } from "../stageshow/stage";

/** The kit's look, pointed at the editor's own tokens (public/assets/product/product.css) */
export const EDITOR_LOOK: LookTokens = {
  "--ss-font": "var(--font-text)",
  "--ss-mono": "var(--font-mono)",
  "--ss-canvas": "var(--d-bg)",
  "--ss-surface": "var(--d-bg)",
  "--ss-chrome": "var(--d-bg)",
  "--ss-raised": "var(--d-raise)",
  "--ss-line": "var(--d-line)",
  "--ss-line-faint": "var(--d-line)",
  "--ss-text": "var(--d-muted)",
  "--ss-text-strong": "var(--d-ink)",
  "--ss-text-faint": "var(--d-muted)",
  "--ss-icon": "var(--d-ink)",
  "--ss-accent": "var(--d-tint)",
  "--ss-accent-soft": "color-mix(in oklab, var(--d-tint) 18%, transparent)",
  "--ss-success-text": "var(--d-add)",
  "--ss-danger-text": "var(--d-muted)",
  "--ss-shadow-window": "var(--shot-shadow)",
};

/** The same parts on the page's own colours, so they follow light and dark mode */
export const PAGE_LOOK: LookTokens = {
  "--ss-font": "var(--font-text)",
  "--ss-mono": "var(--font-mono)",
  "--ss-canvas": "transparent",
  "--ss-surface": "var(--p-bg)",
  "--ss-text": "var(--p-muted)",
  "--ss-text-strong": "var(--p-ink)",
  "--ss-text-faint": "var(--p-muted)",
  "--ss-icon": "var(--p-ink)",
};
