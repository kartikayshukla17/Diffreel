// Example session logs for tests, written the way Claude Code writes them.
// Shared by the core's tests and the command line's.

import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// --- A small session log, written the way Claude Code writes one ----------

let clock = Date.parse("2026-12-17T10:00:00Z");
const tick = () => {
  clock += 1000;
  return new Date(clock).toISOString();
};
let n = 0;
const uuid = () => `${String(++n).padStart(8, "0")}-0000-0000-0000-000000000000`;

export const entry = (fields: Record<string, unknown>) =>
  JSON.stringify({
    parentUuid: null,
    isSidechain: false,
    sessionId: "s1",
    cwd: "/p",
    uuid: uuid(),
    timestamp: tick(),
    ...fields,
  });
export const ask = (text: string) =>
  entry({
    type: "user",
    message: {
      role: "user",
      content: [
        { type: "text", text: "<system-reminder>\nNot typed by the person\n</system-reminder>" },
        { type: "text", text },
      ],
    },
  });
export const tool = (id: string, name: string, input: unknown) =>
  entry({ type: "assistant", message: { content: [{ type: "tool_use", id, name, input }] } });
export const result = (id: string, content: string, is_error = false) =>
  entry({
    type: "user",
    message: { content: [{ type: "tool_result", tool_use_id: id, content, is_error }] },
  });
export const reply = (text: string) =>
  entry({ type: "assistant", message: { content: [{ type: "text", text }] } });

export const LOG = [
  JSON.stringify({ type: "session-owner", sessionId: "s1" }),
  `{"type":"api-request-blob","message":{"role":"user","content":"a copy, never read"}}`,
  ask("fix the login bug"),
  tool("toolu_aaaa0001", "Read", { file_path: "/p/app/login.ts" }),
  result("toolu_aaaa0001", "file text"),
  tool("toolu_aaaa0002", "Edit", {
    file_path: "/p/app/login.ts",
    old_string: "if (user) {",
    new_string: "if (user && user.active) {\n  start(user);",
  }),
  result("toolu_aaaa0002", "ok"),
  tool("toolu_aaaa0003", "Bash", { command: "npm test", description: "Run the tests" }),
  result("toolu_aaaa0003", "Exit code 1\n2 failed, 10 passed", true),
  tool("toolu_aaaa0004", "Bash", { command: "npm test", description: "Run the tests again" }),
  result("toolu_aaaa0004", "12 passed"),
  entry({
    type: "assistant",
    isSidechain: true,
    message: { content: [{ type: "text", text: "subagent" }] },
  }),
  entry({ type: "system", subtype: "compact_boundary", content: "Conversation compacted" }),
  entry({
    type: "user",
    isCompactSummary: true,
    message: { content: "This session is being continued…" },
  }),
  ask("commit it"),
  tool("toolu_aaaa0005", "Bash", {
    command: `git -c user.name="x" commit -m "$(cat <<'EOF'\nFix login for inactive users\n\nMore.\nEOF\n)"`,
  }),
  result("toolu_aaaa0005", "[main 1a2b3c] Fix login"),
  reply("Done. The login bug is fixed and committed."),
  "{not json, cut short by a crash",
];

export async function fixture(): Promise<string> {
  const folder = await mkdtemp(path.join(os.tmpdir(), "diffreel-"));
  const file = path.join(folder, "s1.jsonl");
  await writeFile(file, `${LOG.join("\n")}\n`);
  return file;
}

/** Write any lines as a session log; returns its path. */
export async function writeLog(lines: string[], name = "s1"): Promise<string> {
  const folder = await mkdtemp(path.join(os.tmpdir(), "diffreel-"));
  const file = path.join(folder, `${name}.jsonl`);
  await writeFile(file, `${lines.join("\n")}\n`);
  return file;
}
