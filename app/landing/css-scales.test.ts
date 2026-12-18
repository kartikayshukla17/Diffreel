// Our CSS writes font sizes, spaces and corners only through the scales in public/assets/product/sizes.css, so a
// resize is made there once and a new section never invents a size of its own (skills.md, "Sizes").
//
// Checked: font-size and the size in font, gap, padding, margin and border-radius. A value may be a token, 0,
// auto, a percentage, an em, a container or window unit, or a hairline of 1 or 2px. A rem or a larger px fails.
// Not checked: widths, heights and positions, which belong to a component's own geometry, and custom properties.

import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

const ROOT = path.resolve(import.meta.dirname, "../..");

/** Files that are allowed their own sizes, and why */
const EXEMPT = new Map([
  ["public/assets/product/sizes.css", "it defines the scales"],
  ["app/landing/kit.css", "it only imports the kit"],
  // The hero's editor is a stageshow stage: drawn at one design size and scaled as a whole, like a picture
  ["app/landing/hero-demo/hero-demo.css", "a stage scaled as a picture"],
]);

const CHECKED =
  /^(font-size|font|gap|row-gap|column-gap|padding(-[a-z-]+)?|margin(-[a-z-]+)?|border(-[a-z]+)*-radius)$/;

/** Every fixed size in one stylesheet's text that should have been a token, with its line */
export function fixedSizes(css: string): { line: number; text: string }[] {
  const found: { line: number; text: string }[] = [];
  // Comments go, but their line breaks stay so the line numbers still match
  const text = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  for (const m of text.matchAll(/([a-z-]+)\s*:\s*([^;{}]+)/g)) {
    const [whole, prop, raw] = m;
    if (!CHECKED.test(prop)) continue;
    // In the font shorthand, the part after the slash is the line height, which is not a size here
    const value = prop === "font" ? raw.replace(/\/\s*[^\s,)]+/g, "") : raw;
    const bad = [...value.matchAll(/(-?\d*\.?\d+)(rem|px)\b/g)].filter(
      ([, n, unit]) => unit === "rem" || Math.abs(Number(n)) > 2,
    );
    if (bad.length)
      found.push({ line: text.slice(0, m.index).split("\n").length, text: whole.trim() });
  }
  return found;
}

async function stylesheets(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await stylesheets(rel)));
    else if (entry.name.endsWith(".css") && !EXEMPT.has(rel)) out.push(rel);
  }
  return out;
}

test("the checker finds a fixed size and passes a token", () => {
  const css = [
    ".a { padding: 1.25rem var(--s-2); }",
    ".b { font: 500 0.875rem/1.5rem var(--font-text); }",
    ".c { gap: var(--s-3); margin: 0 auto; border-radius: 50%; }",
    ".d { font: 500 var(--t-small)/1.25rem var(--font-text); border-radius: 2px 2px 0 0; }",
    ".e { margin-inline: calc(var(--card-inset) - 12px); }",
    ".f { --gap: 0.25rem; width: 3rem; }",
  ].join("\n");
  assert.deepEqual(
    fixedSizes(css).map((f) => f.line),
    [1, 2, 5],
  );
});

test("the page's CSS takes its sizes from the scales", async () => {
  const files = [
    ...(await stylesheets("app/landing")),
    ...(await stylesheets("public/assets/product")),
  ];
  assert.ok(files.length > 10, "the stylesheets were found");
  const report: string[] = [];
  for (const file of files) {
    for (const { line, text } of fixedSizes(await readFile(path.join(ROOT, file), "utf8"))) {
      report.push(`${file}:${line}  ${text}`);
    }
  }
  assert.equal(report.length, 0, `Use a token from sizes.css instead:\n${report.join("\n")}`);
});
