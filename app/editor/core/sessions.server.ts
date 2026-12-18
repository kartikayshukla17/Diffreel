// Sessions from every coding agent Diffreel reads, behind one interface.
// Each agent has its own reader; callers never need to know which wrote a log.

import { stat } from "node:fs/promises";
import path from "node:path";
import { claudeCode } from "./claude-code.server.ts";
import { withCommitCode } from "./git.server.ts";
import type { Agent, Moment, SessionInfo } from "./types.ts";

export { promptText } from "./claude-code.server.ts";

export const AGENTS: readonly Agent[] = [claudeCode];

/** Every agent's sessions worked in this folder, newest first. */
export async function listSessions(cwd: string): Promise<SessionInfo[]> {
  const all = (await Promise.all(AGENTS.map((agent) => agent.list(cwd)))).flat();
  return all.sort((a, b) => b.modified.getTime() - a.modified.getTime());
}

/** The log file for a path, a session id or the start of one. */
export async function findSession(ref: string, cwd: string): Promise<string> {
  if (ref.endsWith(".jsonl")) {
    await stat(ref);
    return path.resolve(ref);
  }
  for (const agent of AGENTS) {
    const found = await agent.find(ref, cwd);
    if (found) return found;
  }
  throw new Error(`No session found for "${ref}". List them with: diffreel sessions`);
}

/** Every moment in a session log, in order, with commits carrying their diffs from git. */
export async function readMoments(file: string): Promise<Moment[]> {
  return withCommitCode(await claudeCode.read(file));
}
