// Builds the editor's page once, in memory, when `diffreel open` starts.
// It is the built editor: no watcher, no reloading, nothing kept running.

import { readFile } from "node:fs/promises";
import path from "node:path";
import { build, type Plugin, stop } from "esbuild";
import { FONTS } from "../core/composition.ts";

const UI = path.join(import.meta.dirname, "..", "ui");
const APP_CSS = path.join(import.meta.dirname, "..", "..", "app.css");

export interface Bundle {
  js: string;
  css: string;
}

/**
 * The editor's tokens, taken from app/app.css so there is one place to change
 * them. Tailwind's @theme block becomes plain custom properties, and the
 * fonts it names are loaded from the files the export uses.
 */
async function tokens(): Promise<string> {
  const source = await readFile(APP_CSS, "utf8");
  const root = source.match(/:root\s*\{[^}]*\}/)?.[0] ?? "";
  const theme = source.match(/@theme\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";
  const values = theme
    .split("\n")
    .filter((line) => !/:\s*initial\s*;/.test(line))
    .join("\n");
  const family = (name: string) =>
    theme.match(new RegExp(`--font-${name}:\\s*"([^"]+)"`))?.[1] ?? "";
  const faces = Object.keys(FONTS).map((file) => {
    const mono = file.includes("mono");
    const weight = file.match(/-(\d00)\./)?.[1] ?? "400 700";
    return `@font-face { font-family: "${family(mono ? "mono" : "sans")}"; font-weight: ${weight}; font-display: block; src: url("/${file}") format("woff2"); }`;
  });
  return `${faces.join("\n")}\n${root}\n:root {${values}\n}\n`;
}

const tokensPlugin: Plugin = {
  name: "diffreel-tokens",
  setup(builder) {
    builder.onResolve({ filter: /^diffreel:tokens$/ }, () => ({
      path: "tokens.css",
      namespace: "diffreel",
    }));
    builder.onLoad({ filter: /.*/, namespace: "diffreel" }, async () => ({
      contents: await tokens(),
      loader: "css",
    }));
  },
};

export async function bundleEditor(): Promise<Bundle> {
  const result = await build({
    entryPoints: [path.join(UI, "main.tsx")],
    bundle: true,
    write: false,
    outdir: "out",
    format: "esm",
    target: "es2022",
    minify: true,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [tokensPlugin],
    // Served by the editor server, from the same files the export uses.
    external: ["/fonts/*"],
    logLevel: "silent",
  });
  // esbuild keeps a helper process running until told to stop.
  await stop();
  const file = (extension: string) =>
    result.outputFiles.find((each) => each.path.endsWith(extension))?.text ?? "";
  return { js: file(".js"), css: file(".css") };
}
