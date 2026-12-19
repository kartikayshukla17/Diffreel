// A video as a HyperFrames composition: the HTML that both the export and
// the editor's player render. One clip fills the frame at a time; where
// clips on different lanes overlap, the one that started last is painted on
// top. Captions are painted over everything, at the foot.
//
// Frames are drawn for a phone screen: a 1920-wide frame shows at about a
// fifth of its size there, so no text is smaller than 40px, and long code or
// output is cut to the lines that matter, never shrunk to fit.

import {
  BotIcon,
  CheckTickCircleIcon,
  ClipboardCheckIcon,
  CodeIcon,
  GitBranchIcon,
  GlobeIcon,
  type IconNode,
  type IconSvgElement,
  LaptopIcon,
  MultipleCrossCancelCircleIcon,
  SearchIcon,
  UserIcon,
} from "@pikaicons/core-free";
import { duration } from "./edit.ts";
import { hide } from "./secrets.ts";
import { type Clip, LANES, type Moment, type Project } from "./types.ts";

export const COMPOSITION_ID = "diffreel";

/** Seconds the end card lasts. */
export const END_CARD = 2;
/** Where the end card sends people, until Diffreel has its own domain. */
export const SITE = "diffreel.vercel.app";

/** The font files a composition loads, by the name it loads them from, and the package file. */
export const FONTS: Record<string, string> = {
  "fonts/instrument-sans.woff2":
    "@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2",
  "fonts/geist-mono-400.woff2": "@fontsource/geist-mono/files/geist-mono-latin-400-normal.woff2",
  "fonts/geist-mono-500.woff2": "@fontsource/geist-mono/files/geist-mono-latin-500-normal.woff2",
};

/** Code lines a frame shows before it says how many more there are. */
const CODE_LINES = 8;
/** Lines of a command's output a frame shows, from the end. */
const OUTPUT_LINES = 4;

const html = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function svg(icon: IconSvgElement): string {
  const node = ([tag, attrs, children = []]: IconNode): string => {
    const written = Object.entries(attrs)
      .map(
        ([name, value]) =>
          `${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${html(value)}"`,
      )
      .join(" ");
    return `<${tag} ${written}>${children.map(node).join("")}</${tag}>`;
  };
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">${icon.map(node).join("")}</svg>`;
}

function byStart(a: Clip, b: Clip) {
  return a.start - b.start || LANES.indexOf(a.lane) - LANES.indexOf(b.lane);
}

/** A file's path from the folder the agent worked in, or its last two parts. */
function where(file: string, cwd?: string): string {
  if (cwd && file.startsWith(`${cwd}/`)) return file.slice(cwd.length + 1);
  return file.split("/").filter(Boolean).slice(-2).join("/");
}

function panel(icon: IconSvgElement, label: string, body: string): string {
  return `<div class="panel"><header class="panel__head">${svg(icon)}<span>${html(label)}</span></header><div class="panel__body">${body}</div></div>`;
}

function codeFrame(moment: Moment, text?: string): string {
  const code = moment.code ?? { file: "", removed: [], added: [] };
  // What was added matters most; keep a few removed lines for what it replaced.
  const removed = Math.min(code.removed.length, Math.max(3, CODE_LINES - code.added.length));
  const added = Math.min(code.added.length, CODE_LINES - removed);
  const rows = [
    ...code.removed.slice(0, removed).map((line) => ({ kind: "removed", text: `- ${line}` })),
    ...code.added.slice(0, added).map((line) => ({ kind: "added", text: `+ ${line}` })),
  ];
  const left = code.removed.length + code.added.length - rows.length;
  if (left) rows.push({ kind: "more", text: `${left} more line${left === 1 ? "" : "s"}` });
  const lines = rows
    .map((row) => `<div class="line line--${row.kind}">${html(row.text)}</div>`)
    .join("");
  const label = text ?? where(code.file, moment.cwd);
  return panel(CodeIcon, label, `<div class="code">${lines}</div>`);
}

function terminalFrame(moment: Moment, text?: string): string {
  const command = (moment.command ?? moment.title).split("\n")[0] ?? "";
  const output = (moment.detail ?? "")
    .split("\n")
    .filter((line) => line.trim())
    .slice(-OUTPUT_LINES);
  const status =
    moment.ok === undefined
      ? ""
      : moment.ok
        ? `<p class="status status--passed">${svg(CheckTickCircleIcon)}<span>Passed</span></p>`
        : `<p class="status status--failed">${svg(MultipleCrossCancelCircleIcon)}<span>Failed</span></p>`;
  const body = `<div class="terminal"><div class="line line--command">${html(`$ ${command}`)}</div>${output
    .map((line) => `<div class="line line--output">${html(line)}</div>`)
    .join("")}</div>${status}`;
  const icon = moment.kind === "test" ? ClipboardCheckIcon : LaptopIcon;
  return panel(icon, text ?? moment.title, body);
}

function webFrame(moment: Moment, text?: string): string {
  const looked = moment.title.replace(/^Looked up /, "");
  const page = /^https?:\/\//.test(looked);
  const address = looked.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const field = `<p class="address">${page ? "" : svg(SearchIcon)}<span>${html(address)}</span></p>`;
  return panel(GlobeIcon, text ?? (page ? "Looked up a page" : "Searched the web"), field);
}

function chatFrame(moment: Moment, text?: string): string {
  const asked = moment.kind === "ask";
  const words = text ?? moment.detail ?? moment.title;
  return panel(
    asked ? UserIcon : BotIcon,
    asked ? "You asked" : "The agent replied",
    `<p class="message">${html(words)}</p>`,
  );
}

function commitFrame(moment: Moment, text?: string): string {
  const message =
    text ??
    (moment.title.replace(/^Committed:?\s*/, "") || (moment.command ?? "").split("\n")[0] || "");
  return panel(
    GitBranchIcon,
    "Committed",
    `<p class="message message--commit">${html(message)}</p>`,
  );
}

function plainFrame(words: string): string {
  return `<p class="plain">${html(words)}</p>`;
}

/** What a moment's frame shows. `text`, given by a person or the agent, replaces its words. */
function draw(moment: Moment, text?: string): string {
  switch (moment.kind) {
    case "ask":
    case "reply":
      return chatFrame(moment, text);
    case "edit":
      return codeFrame(moment, text);
    case "command":
    case "test":
      return terminalFrame(moment, text);
    case "commit":
      return commitFrame(moment, text);
    case "web":
      return webFrame(moment, text);
    default:
      return plainFrame(text ?? moment.title);
  }
}

function frame(project: Project, clip: Clip): string {
  const moment = project.moments[clip.moment ?? ""];
  // A commit on the code lane shows its diff from git, like an edit.
  const inside = !moment
    ? plainFrame(clip.text ?? "")
    : clip.lane === "code" && moment.code
      ? codeFrame(moment, clip.text)
      : draw(moment, clip.text);
  return `<section class="clip frame frame--${clip.lane}" id="clip-${html(clip.id)}" data-clip="${html(clip.id)}" data-start="${clip.start}" data-duration="${clip.length}">${inside}</section>`;
}

function caption(clip: Clip): string {
  return `<div class="clip caption" id="clip-${html(clip.id)}" data-clip="${html(clip.id)}" data-start="${clip.start}" data-duration="${clip.length}"><p>${html(clip.text ?? "")}</p></div>`;
}

function endCard(at: number): string {
  return `<section id="end-card" class="clip end-card" data-start="${at}" data-duration="${END_CARD}"><p>Made with Diffreel</p><p class="end-card__site">${SITE}</p></section>`;
}

// The editor's tokens (app/app.css), at video scale.
const STYLE = `
@font-face { font-family: "Instrument Sans"; font-weight: 400 700;
  src: url("fonts/instrument-sans.woff2") format("woff2"); }
@font-face { font-family: "Geist Mono"; font-weight: 400;
  src: url("fonts/geist-mono-400.woff2") format("woff2"); }
@font-face { font-family: "Geist Mono"; font-weight: 500;
  src: url("fonts/geist-mono-500.woff2") format("woff2"); }
:root { --screen: #0b0c0e; --surface: #16171a; --raised: #202226; --separator: #2c2e33;
  --edge: #3b3e45; --primary: #f1f2f4; --secondary: #c5c8ce; --muted: #9a9ea7;
  --success: #86b98f; --danger: #e0857c; --now: #5c8dff;
  --added: color-mix(in srgb, #86b98f 18%, #0b0c0e);
  --removed: color-mix(in srgb, #e0857c 18%, #0b0c0e);
  --sans: "Instrument Sans", system-ui, sans-serif;
  --mono: "Geist Mono", ui-monospace, Menlo, monospace; }
body { margin: 0; }
#root { position: relative; overflow: hidden; background: var(--screen); color: var(--primary);
  font-family: var(--sans); }
.frame { position: absolute; inset: 0; box-sizing: border-box; padding: 72px 96px 216px;
  display: flex; flex-direction: column; justify-content: center; background: var(--screen); }
.icon { width: 48px; height: 48px; flex: none; }
.panel { display: flex; flex-direction: column; min-height: 0; max-height: 100%;
  border: 2px solid var(--separator); border-radius: 24px; background: var(--surface); overflow: hidden; }
.panel__head { display: flex; align-items: center; gap: 20px; padding: 28px 48px;
  border-bottom: 2px solid var(--separator); color: var(--muted); font-size: 40px; }
.panel__body { padding: 36px 0; min-height: 0; }
.panel__body:has(> .code) { padding: 0 0 20px; }
.code { font-family: var(--mono); font-size: 44px; line-height: 68px; }
.line { padding: 0 48px; white-space: pre; overflow: hidden; text-overflow: ellipsis; }
.line--removed { background: var(--removed); }
.line--added { background: var(--added); }
.terminal { font-family: var(--mono); font-size: 44px; line-height: 68px; }
.line--output { color: var(--secondary); }
.status { display: flex; align-items: center; gap: 20px; margin: 24px 48px 0; font-size: 56px;
  font-weight: 500; }
.status .icon { width: 64px; height: 64px; }
.status--passed { color: var(--success); }
.status--failed { color: var(--danger); }
.address { display: flex; align-items: center; gap: 24px; margin: 16px 48px; padding: 28px 36px;
  border-radius: 28px; background: var(--raised); font-size: 56px; line-height: 1.2; }
.address span { min-width: 0; word-break: break-all; display: -webkit-box;
  -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; }
.address .icon { color: var(--muted); }
.message { margin: 0 48px; font-size: 60px; line-height: 1.3; white-space: pre-line;
  text-wrap: pretty; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 5;
  overflow: hidden; }
.message--commit { font-size: 72px; line-height: 1.25; font-weight: 500; text-wrap: balance; }
.line--more { font-family: var(--sans); color: var(--muted); padding-top: 8px; }
.plain { margin: 0; font-size: 64px; line-height: 1.25; text-align: center; text-wrap: balance; }
.caption { position: absolute; inset: auto 0 0 0; height: 216px; display: grid;
  place-items: center; z-index: 1; }
.caption p { margin: 0; padding: 16px 36px; border-radius: 20px; background: var(--raised);
  font-size: 52px; line-height: 1.25; max-width: 1600px; text-align: center; text-wrap: balance; }
.end-card { position: absolute; inset: 0; z-index: 2; display: grid; place-content: center;
  gap: 24px; background: var(--screen); text-align: center; }
.end-card p { margin: 0; font-size: 72px; font-weight: 500; }
.end-card .end-card__site { font-size: 40px; font-weight: 400; color: var(--muted); }
`;

/** The video as HTML, with every secret not let through drawn as dots. */
export function composition(video: Project): string {
  const project = hide(video);
  const { width, height } = project.size;
  const shown = project.clips.filter((clip) => clip.lane !== "captions").sort(byStart);
  const captions = project.clips.filter((clip) => clip.lane === "captions").sort(byStart);
  const length = duration(project);
  const card = project.endCard !== false;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=${width}, height=${height}">
<title>${html(project.name)}</title>
<style>${STYLE}#root { width: ${width}px; height: ${height}px; }</style>
</head>
<body>
<div id="root" data-composition-id="${COMPOSITION_ID}" data-no-timeline data-start="0" data-width="${width}" data-height="${height}" data-duration="${card ? length + END_CARD : length}" data-fps="${project.fps}">
${[...shown.map((clip) => frame(project, clip)), ...captions.map(caption), ...(card ? [endCard(length)] : [])].join("\n")}
</div>
</body>
</html>
`;
}
