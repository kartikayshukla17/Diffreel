// Hiding secrets. Before a video is shown or exported, anything in its text
// that looks private is found and drawn as dots, in the text itself, so no
// frame ever holds the original.

import { type Change, EditError } from "./edit.ts";
import type { Clip, Project } from "./types.ts";

export type SecretKind = "key" | "env value" | "random string" | "email" | "home folder";

export interface Found {
  kind: SecretKind;
  value: string;
  /** Where the value starts in the text. */
  index: number;
}

/** One secret in a video, wherever it shows. */
export interface Catch {
  /** Short and stable: the same value always has the same id. */
  id: string;
  kind: SecretKind;
  value: string;
  /** The start and end of it, enough to tell which it is without showing it. */
  preview: string;
  /** The clips it shows in, in order. */
  clips: string[];
  /** How many clips it shows in. */
  count: number;
  /** Let through on purpose. */
  allowed: boolean;
}

/** Token formats whose shape gives them away. */
const KEYS = [
  /sk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/g, // OpenAI, Anthropic
  /\bgh[pousr]_[A-Za-z0-9]{30,}/g, // GitHub
  /\bgithub_pat_[A-Za-z0-9_]{22,}/g,
  /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, // AWS
  /\bxox[abposr]-[A-Za-z0-9-]{10,}/g, // Slack
  /\bAIza[0-9A-Za-z_-]{35}/g, // Google
  /\b[rsp]k_(?:live|test)_[A-Za-z0-9]{16,}/g, // Stripe
  /\bnpm_[A-Za-z0-9]{36}\b/g,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, // JWT
];

/** A setting's name that says its value is private. */
const PRIVATE_NAME =
  /secret|token|passw|pwd|credential|dsn|auth(?!or)|api_?key|access_?key|private_?key|_key$/i;

/** `NAME=value`, as in a .env file or after `export`. */
const ASSIGNMENT =
  /(?:^|[\s;&(])(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=("[^"\n]*"|'[^'\n]*'|[^\s;&)]+)/gm;
/** `name: "value"` or `name = 'value'`, as in code and config. */
const QUOTED = /([A-Za-z_][\w-]*)["']?\s*[:=]\s*(["'])([^"'\s]{4,})\2/g;

const RUN = /[A-Za-z0-9+/=_-]{24,}/g;
const HEX = /\b(?:[0-9a-f]{32,}|[0-9A-F]{32,})\b/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const HOME = /(?:\/Users\/|\/home\/|[A-Z]:\\Users\\)([^/\\\s"'`:;,)]+)/g;

/** Bits of surprise per character: random strings score high, words and paths low. */
function entropy(text: string): number {
  const counts = new Map<string, number>();
  for (const char of text) counts.set(char, (counts.get(char) ?? 0) + 1);
  let bits = 0;
  for (const count of counts.values()) {
    const share = count / text.length;
    bits -= share * Math.log2(share);
  }
  return bits;
}

/** Random letters and digits. A path is judged by its longest part, so folder names don't count. */
function looksRandom(run: string): boolean {
  const part = run.split("/").reduce((a, b) => (b.length > a.length ? b : a), "");
  if (part.length < 16) return false;
  // A random string's characters rarely repeat, so it scores near log2 of its length.
  const enough = Math.min(4, Math.log2(part.length) - 0.5);
  return /[a-z]/.test(part) && /[A-Z]/.test(part) && /\d/.test(part) && entropy(part) >= enough;
}

/** A git object name, as git prints it beside a commit or a ref: not a secret. */
function gitHash(text: string, index: number, value: string): boolean {
  if (value.length !== 40 && value.length !== 64) return false;
  const before = text.slice(Math.max(0, index - 7), index);
  const after = text.slice(index + value.length, index + value.length + 8);
  return /commit $/.test(before) || /^\s+(HEAD|refs\/)/.test(after);
}

/** Everything in `text` that looks private. `file` is the file the text came from, if any. */
export function findSecrets(text: string, file?: string): Found[] {
  const found: Found[] = [];
  const add = (kind: SecretKind, value: string, index: number) => {
    const end = index + value.length;
    if (!value || found.some((each) => index < each.index + each.value.length && each.index < end))
      return;
    found.push({ kind, value, index });
  };

  for (const pattern of KEYS) {
    for (const match of text.matchAll(pattern)) add("key", match[0], match.index);
  }

  const envFile = /(^|\/)\.env(\.|$)/.test(file ?? "");
  for (const match of text.matchAll(ASSIGNMENT)) {
    const [whole, name = "", raw = ""] = match;
    if (!envFile && !PRIVATE_NAME.test(name)) continue;
    const value = raw.replace(/^(["'])(.*)\1$/, "$2");
    if (!value || /^\$|^(true|false|null)$|^•+$/i.test(value)) continue;
    add("env value", value, match.index + whole.lastIndexOf(value));
  }
  for (const match of text.matchAll(QUOTED)) {
    const [whole, name = "", , value = ""] = match;
    if (!PRIVATE_NAME.test(name)) continue;
    add("env value", value, match.index + whole.lastIndexOf(value));
  }

  for (const match of text.matchAll(HEX)) {
    if (!gitHash(text, match.index, match[0])) add("random string", match[0], match.index);
  }
  for (const match of text.matchAll(RUN)) {
    if (looksRandom(match[0])) add("random string", match[0], match.index);
  }

  for (const match of text.matchAll(EMAIL)) {
    if (!match[0].startsWith("git@")) add("email", match[0], match.index);
  }
  for (const match of text.matchAll(HOME)) {
    const name = match[1] ?? "";
    if (name === "Shared" || name.startsWith("$")) continue;
    add("home folder", name, match.index + match[0].length - name.length);
  }

  return found.sort((a, b) => a.index - b.index);
}

/** What a secret is drawn as. */
export const DOTS = "••••";

/** A value this long is hidden wherever it shows, not only where it was found. */
const ANYWHERE = 8;

function hash(value: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0").slice(0, 4);
}

function preview(value: string): string {
  return value.length <= 6 ? `${value.slice(0, 1)}…` : `${value.slice(0, 4)}…${value.slice(-2)}`;
}

/** A piece of a video's text, the file it came from, and whether it is drawn. */
interface Piece {
  text: string;
  file?: string;
  shown: boolean;
}

/** Every piece of text a clip can draw, in the order its frame draws them. */
function pieces(project: Project, clip: Clip): Piece[] {
  const moment = clip.moment ? project.moments[clip.moment] : undefined;
  const list: Piece[] = [];
  if (clip.text) list.push({ text: clip.text, shown: true });
  if (!moment) return list;
  for (const text of [moment.title, moment.command, moment.detail]) {
    if (text) list.push({ text, shown: true });
  }
  if (moment.code) {
    const { file, removed, added } = moment.code;
    // A file under the folder worked in is named from there, so its full path never shows.
    const inside = Boolean(moment.cwd && file.startsWith(`${moment.cwd}/`));
    list.push({ text: file, shown: !inside });
    for (const line of [...removed, ...added]) list.push({ text: line, file, shown: true });
  }
  return list;
}

/** Where each secret sits in a piece of text: found there, or a long one found elsewhere. */
function spans(piece: Piece, anywhere: string[]): Found[] {
  const found = findSecrets(piece.text, piece.file);
  for (const value of anywhere) {
    for (let at = piece.text.indexOf(value); at >= 0; at = piece.text.indexOf(value, at + 1)) {
      if (
        !found.some((each) => at < each.index + each.value.length && each.index < at + value.length)
      )
        found.push({ kind: "random string", value, index: at });
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

/** Every secret a video shows, in the order they first show. */
export function secretsIn(project: Project): Catch[] {
  const allowed = new Set(project.secrets?.allowed ?? []);
  const catches = new Map<string, Catch>();
  const all = project.clips.flatMap((clip) =>
    pieces(project, clip).map((piece) => ({ clip, piece })),
  );
  for (const { piece } of all) {
    for (const { kind, value } of findSecrets(piece.text, piece.file)) {
      const id = hash(value);
      if (!catches.has(id)) {
        catches.set(id, {
          id,
          kind,
          value,
          preview: preview(value),
          clips: [],
          count: 0,
          allowed: allowed.has(id),
        });
      }
    }
  }
  const anywhere = longOnes([...catches.values()]);
  for (const { clip, piece } of all) {
    if (!piece.shown) continue;
    for (const { value } of spans(piece, anywhere)) {
      const each = catches.get(hash(value));
      if (!each) continue;
      if (!each.clips.includes(clip.id)) each.clips.push(clip.id);
      each.count = each.clips.length;
    }
  }
  return [...catches.values()].filter((each) => each.count > 0);
}

function longOnes(catches: Catch[]): string[] {
  return catches
    .filter((each) => each.kind !== "home folder" && each.value.length >= ANYWHERE)
    .map((each) => each.value)
    .sort((a, b) => b.length - a.length);
}

/** The video with every secret not let through drawn as dots: what is shown and exported. */
export function hide(project: Project): Project {
  const allowed = new Set(project.secrets?.allowed ?? []);
  const anywhere = longOnes(secretsIn(project)).filter((value) => !allowed.has(hash(value)));
  const clean = (text: string, file?: string) => {
    let out = "";
    let from = 0;
    for (const { value, index } of spans({ text, file, shown: true }, anywhere)) {
      if (allowed.has(hash(value)) || index < from) continue;
      out += text.slice(from, index) + DOTS;
      from = index + value.length;
    }
    return out + text.slice(from);
  };
  const copy = structuredClone(project);
  copy.name = clean(copy.name);
  for (const clip of copy.clips) if (clip.text) clip.text = clean(clip.text);
  for (const moment of Object.values(copy.moments)) {
    for (const field of ["title", "detail", "command", "cwd"] as const) {
      const text = moment[field];
      if (text) moment[field] = clean(text);
    }
    if (moment.code) {
      const { file } = moment.code;
      moment.code = {
        file: clean(file),
        removed: moment.code.removed.map((line) => clean(line, file)),
        added: moment.code.added.map((line) => clean(line, file)),
      };
    }
  }
  return copy;
}

function catchFor(project: Project, id: string): Catch {
  const list = secretsIn(project);
  const found = list.find((each) => each.id === id);
  if (!found) {
    const ids = list.map((each) => each.id).join(", ");
    throw new EditError(`There is no secret "${id}". Secrets: ${ids || "none"}.`);
  }
  return found;
}

/** Show a secret as it is, on purpose. */
export function allowSecret(project: Project, id: string): Change {
  const found = catchFor(project, id);
  const copy = structuredClone(project);
  const allowed = new Set(copy.secrets?.allowed ?? []).add(id);
  copy.secrets = { ...copy.secrets, allowed: [...allowed] };
  const places = `${found.count} place${found.count === 1 ? "" : "s"}`;
  return {
    project: copy,
    note: `Let ${found.preview} (${found.kind}) through; it shows in ${places}.`,
  };
}

/** Draw a secret that was let through as dots again. */
export function hideSecret(project: Project, id: string): Change {
  const found = catchFor(project, id);
  const copy = structuredClone(project);
  const allowed = (copy.secrets?.allowed ?? []).filter((each) => each !== id);
  copy.secrets = { ...copy.secrets, allowed };
  return { project: copy, note: `Hid ${found.preview} (${found.kind}) again.` };
}

/** The video, with every secret it shows marked as seen. */
export function markSeen(project: Project): Project {
  const seen = new Set([
    ...(project.secrets?.seen ?? []),
    ...secretsIn(project).map((each) => each.id),
  ]);
  return { ...project, secrets: { ...project.secrets, seen: [...seen] } };
}

/** What export waits to have seen, as "1 secret" or "2 new secrets"; undefined when nothing. */
export function waiting(project: Project): string | undefined {
  const seen = project.secrets?.seen ?? [];
  const unseen = secretsIn(project).filter((each) => !seen.includes(each.id)).length;
  if (!unseen) return undefined;
  return `${unseen} ${seen.length ? "new " : ""}secret${unseen === 1 ? "" : "s"}`;
}
