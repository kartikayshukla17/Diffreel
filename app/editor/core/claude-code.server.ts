// Claude Code's reader: session logs (~/.claude/projects/<folder>/<id>.jsonl).
//
// A log keeps every line, compactions included: a compaction adds a summary
// and a boundary line and deletes nothing. So the whole session is always
// here, and we read the raw lines, never the summaries.
//
// Most of a long log is pasted images and copies of API requests. Only lines
// that start with {"parentUuid" are messages, so the rest is skipped unparsed.

import { createReadStream } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import type { Agent, Moment, MomentKind, SessionInfo } from "./types.ts";

export function claudeHome(): string {
  return process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude");
}

/** The folder Claude Code keeps a working folder's sessions in. */
export function sessionFolder(cwd: string): string {
  return path.join(claudeHome(), "projects", cwd.replace(/[^a-zA-Z0-9]/g, "-"));
}

// --- Reading lines ---------------------------------------------------------

type Json = Record<string, unknown>;

async function* messageLines(file: string): AsyncGenerator<Json> {
  const stream = createReadStream(file, { encoding: "utf8" });
  const lines = createInterface({ input: stream, crlfDelay: Number.POSITIVE_INFINITY });
  try {
    for await (const line of lines) {
      if (!line.startsWith('{"parentUuid"')) continue;
      try {
        yield JSON.parse(line) as Json;
      } catch {
        // A line cut short by a crash: skip it, keep the rest.
      }
    }
  } finally {
    lines.close();
    stream.destroy();
  }
}

// --- Prompts ---------------------------------------------------------------

/** Blocks the app adds to a prompt that the person did not type. */
const ADDED =
  /^\s*(<(system-reminder|browser_instruction|command-name|command-message|command-args|local-command-stdout|local-command-caveat|ide_opened_file|ide_selection|ide_diagnostics|user-prompt-submit-hook)\b|\[Image\b|Caveat: )/;
const ADDED_INLINE =
  /<(system-reminder|ide_selection|ide_opened_file|ide_diagnostics)>[\s\S]*?<\/\1>/g;

/** What the person typed, or "" when the entry is not a prompt. */
export function promptText(content: unknown): string {
  const parts: string[] = [];
  if (typeof content === "string") parts.push(content);
  else if (Array.isArray(content)) {
    for (const block of content as Json[]) {
      if (block?.type === "tool_result") return "";
      if (block?.type === "text" && typeof block.text === "string") parts.push(block.text);
    }
  }
  return parts
    .filter((text) => !ADDED.test(text))
    .map((text) => text.replace(ADDED_INLINE, "").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

// --- Tools -----------------------------------------------------------------

const TEST =
  /\b(vitest|jest|pytest|mocha|playwright test|node --test|cargo test|go test|tsc|typecheck|(npm|pnpm|yarn|bun)( run)? (test|lint|check)|biome (check|lint)|eslint)\b/;
/** `git commit` run as a command, not mentioned inside a script. */
const COMMIT = /(^|&&|;|\|\||\(|\n)\s*git\b(\s+-c\s+\S+)*\s+commit\b/;
const FAILED = /\b[1-9]\d*\s+(failed|failing|errors?)\b|^FAIL\b|^not ok\b/im;
const EDIT_TOOLS = new Set(["Write", "Edit", "MultiEdit", "NotebookEdit"]);
const WEB_TOOLS = /^(WebFetch|WebSearch|mcp__.*(navigate|browser_open))$/;

function firstLine(text: string, max = 100): string {
  const line = text.trim().split("\n")[0]?.trim() ?? "";
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}

function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function lines(text: unknown, max = 14): string[] {
  if (typeof text !== "string" || !text) return [];
  return text
    .split("\n")
    .slice(0, max)
    .map((line) => clip(line, 120));
}

/** The command without the text it feeds in through heredocs (<<'EOF' … EOF). */
function withoutHeredocs(command: string): string {
  return command.replace(/<<-?\s*['"]?(\w+)['"]?([^\n]*)\n[\s\S]*?\n\s*\1\s*(?=\n|$)/g, "<<$1$2");
}

function commitMessage(command: string): string {
  // git commit -F - <<'EOF' (or -m "$(cat <<'EOF'): the first line after it.
  const heredoc = command.match(/\bcommit\b[^\n]*<<-?\s*['"]?\w+['"]?[^\n]*\n([^\n]*)/);
  if (heredoc?.[1]?.trim()) return firstLine(heredoc[1]);
  const quoted = command.match(/\bcommit\b[^\n]*?-[a-zA-Z]*m\s+(["'])([\s\S]*?)\1/);
  return quoted?.[2] ? firstLine(quoted[2]) : "";
}

function resultText(block: Json): string {
  const content = block.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return (content as Json[])
      .filter((part) => part?.type === "text")
      .map((part) => String(part.text ?? ""))
      .join("\n");
  }
  return "";
}

/** A moment for a tool call, or null when the call is not worth showing. */
function toolMoment(block: Json, base: Pick<Moment, "session" | "at" | "cwd">): Moment | null {
  const name = String(block.name ?? "");
  const input = (block.input ?? {}) as Json;
  const id = String(block.id ?? "").slice(-8);
  const start = { id, ...base };

  if (EDIT_TOOLS.has(name)) {
    const file = String(input.file_path ?? input.notebook_path ?? "");
    const short = path.basename(file);
    if (name === "Write") {
      return {
        ...start,
        kind: "edit",
        title: `Wrote ${short}`,
        code: { file, removed: [], added: lines(input.content) },
      };
    }
    const first = name === "MultiEdit" ? ((input.edits as Json[] | undefined)?.[0] ?? {}) : input;
    return {
      ...start,
      kind: "edit",
      title: `Edited ${short}`,
      code: {
        file,
        removed: lines(first.old_string ?? ""),
        added: lines(first.new_string ?? first.new_source ?? ""),
      },
    };
  }

  if (name === "Bash") {
    const command = String(input.command ?? "");
    const said = typeof input.description === "string" ? input.description : "";
    let kind: MomentKind = "command";
    let title = said || firstLine(command);
    const run = withoutHeredocs(command);
    if (COMMIT.test(run)) {
      kind = "commit";
      const message = commitMessage(command);
      title = message ? `Committed: ${message}` : "Committed";
    } else if (TEST.test(run)) {
      kind = "test";
    }
    return { ...start, kind, title: firstLine(title), command: clip(command, 400) };
  }

  if (WEB_TOOLS.test(name)) {
    const where = String(input.url ?? input.query ?? "");
    return { ...start, kind: "web", title: firstLine(where ? `Looked up ${where}` : name) };
  }

  return null;
}

// --- Moments ---------------------------------------------------------------

/** Every moment in one session log, in order. */
async function read(file: string): Promise<Moment[]> {
  const moments: Moment[] = [];
  const waiting = new Map<string, Moment>();
  const fallback = path.basename(file, ".jsonl");

  for await (const entry of messageLines(file)) {
    if (entry.isSidechain) continue;
    const at = String(entry.timestamp ?? "");
    const session = String(entry.sessionId ?? fallback);
    const uuid = String(entry.uuid ?? "").slice(0, 8);
    const message = (entry.message ?? {}) as Json;
    const cwd = typeof entry.cwd === "string" ? entry.cwd : undefined;
    const base = { session, at, cwd };

    if (entry.type === "system" && entry.subtype === "compact_boundary") {
      moments.push({ id: uuid, ...base, kind: "compact", title: "Conversation compacted" });
      continue;
    }

    if (entry.type === "user") {
      if (Array.isArray(message.content)) {
        for (const block of message.content as Json[]) {
          if (block?.type !== "tool_result") continue;
          const moment = waiting.get(String(block.tool_use_id ?? "").slice(-8));
          if (!moment) continue;
          const out = resultText(block);
          moment.ok = !block.is_error && !FAILED.test(out);
          const tail = out.trim().split("\n").slice(-8).join("\n");
          if (moment.kind !== "edit" && tail) moment.detail = clip(tail, 600);
        }
      }
      if (entry.isMeta || entry.isCompactSummary) continue;
      const text = promptText(message.content);
      if (text) {
        moments.push({
          id: uuid,
          ...base,
          kind: "ask",
          title: firstLine(text),
          detail: clip(text, 600),
        });
      }
      continue;
    }

    if (entry.type === "assistant" && Array.isArray(message.content)) {
      for (const block of message.content as Json[]) {
        if (block?.type === "text" && typeof block.text === "string" && block.text.trim()) {
          moments.push({
            id: uuid,
            ...base,
            kind: "reply",
            title: firstLine(block.text),
            detail: clip(block.text.trim(), 600),
          });
        } else if (block?.type === "tool_use") {
          const moment = toolMoment(block, base);
          if (moment) {
            moments.push(moment);
            waiting.set(moment.id, moment);
          }
        }
      }
    }
  }
  return moments;
}

// --- Finding sessions ------------------------------------------------------

/** The time and first prompt of a log, read from its start only. */
async function head(file: string): Promise<{ started?: string; firstAsk?: string }> {
  let started: string | undefined;
  let seen = 0;
  for await (const entry of messageLines(file)) {
    started ??= typeof entry.timestamp === "string" ? entry.timestamp : undefined;
    if (entry.type === "user" && !entry.isMeta && !entry.isSidechain) {
      const text = promptText((entry.message as Json | undefined)?.content);
      if (text) return { started, firstAsk: firstLine(text, 80) };
    }
    if (++seen > 400) break;
  }
  return { started };
}

/** Sessions worked in one folder, newest first. */
async function list(cwd: string): Promise<SessionInfo[]> {
  const folder = sessionFolder(cwd);
  let names: string[];
  try {
    names = (await readdir(folder)).filter((name) => name.endsWith(".jsonl"));
  } catch {
    return [];
  }
  const found = await Promise.all(
    names.map(async (name): Promise<SessionInfo> => {
      const file = path.join(folder, name);
      const info = await stat(file);
      return {
        id: name.slice(0, -".jsonl".length),
        agent: "claude-code",
        path: file,
        bytes: info.size,
        modified: info.mtime,
        ...(await head(file)),
      };
    }),
  );
  return found.sort((a, b) => b.modified.getTime() - a.modified.getTime());
}

/**
 * The log for a session id or the start of one: the working folder's
 * sessions first, then every project's.
 */
async function find(ref: string, cwd: string): Promise<string | undefined> {
  const own = sessionFolder(cwd);
  const root = path.join(claudeHome(), "projects");
  let folders: string[] = [];
  try {
    folders = (await readdir(root)).map((name) => path.join(root, name));
  } catch {
    // No sessions on this machine.
  }
  for (const folder of [own, ...folders.filter((folder) => folder !== own)]) {
    let names: string[] = [];
    try {
      names = await readdir(folder);
    } catch {
      continue;
    }
    const matches = names.filter((name) => name.endsWith(".jsonl") && name.startsWith(ref));
    if (matches.length > 1) {
      throw new Error(`"${ref}" matches ${matches.length} sessions. Give more of the id.`);
    }
    if (matches[0]) return path.join(folder, matches[0]);
  }
  return undefined;
}

export const claudeCode: Agent = { id: "claude-code", name: "Claude Code", list, find, read };
