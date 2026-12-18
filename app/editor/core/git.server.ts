// Code changes from git. A session only shows code its agent edited with its
// own tools; work done through shell commands is invisible to it. A commit
// fixes that: find it in the moment's working folder by its message, and
// carry its diff like any other code change.

import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import type { Moment } from "./types.ts";

const run = promisify(execFile);

/** Lines kept on each side of a change, and the most characters per line. */
const MAX_LINES = 14;
const MAX_WIDTH = 120;

/** Files whose changes no one wants to watch. */
const NOISE =
  /(^|\/)(package-lock\.json|npm-shrinkwrap\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|Cargo\.lock|poetry\.lock|composer\.lock|Gemfile\.lock|go\.sum)$/;

interface Commit {
  hash: string;
  time: number;
  subject: string;
}

interface Repository {
  root: string;
  commits: Commit[];
}

/** git's output, or undefined when git is missing or the folder is not a repository. */
async function git(cwd: string, args: string[]): Promise<string | undefined> {
  try {
    const { stdout } = await run("git", ["-C", cwd, ...args], { maxBuffer: 64 * 1024 * 1024 });
    return stdout;
  } catch {
    return undefined;
  }
}

async function repository(cwd: string): Promise<Repository | undefined> {
  const root = (await git(cwd, ["rev-parse", "--show-toplevel"]))?.trim();
  const log = await git(cwd, ["log", "--all", "--format=%H%x1f%cI%x1f%s"]);
  if (!root || log === undefined) return undefined;
  const commits = log
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [hash = "", time = "", subject = ""] = line.split("\x1f");
      return { hash, time: Date.parse(time), subject };
    });
  return { root, commits };
}

/** The message a commit moment was made with, as its title shows it. */
function message(moment: Moment): string {
  return moment.title.replace(/^Committed:\s*/, "").trim();
}

/** The commit with this message made nearest the moment's time. */
function match(commits: Commit[], moment: Moment): Commit | undefined {
  const wanted = message(moment);
  if (!wanted || wanted === "Committed") return undefined;
  const cut = wanted.endsWith("…") ? wanted.slice(0, -1) : undefined;
  const same = commits.filter((commit) =>
    cut ? commit.subject.startsWith(cut) : commit.subject === wanted,
  );
  const at = Date.parse(moment.at);
  const distance = (commit: Commit) =>
    Number.isNaN(at) || Number.isNaN(commit.time) ? 0 : Math.abs(commit.time - at);
  return same.sort((a, b) => distance(a) - distance(b))[0];
}

const shorten = (line: string) =>
  line.length > MAX_WIDTH ? `${line.slice(0, MAX_WIDTH - 1)}…` : line;

/** The commit's biggest change to one file, capped like other code changes. */
async function change(root: string, hash: string): Promise<Moment["code"]> {
  const stats = await git(root, ["show", "--format=", "--numstat", "--no-renames", hash]);
  if (!stats) return undefined;
  const biggest = stats
    .split("\n")
    .map((line) => line.split("\t"))
    .filter(([added, removed, file]) => file && added !== "-" && removed !== "-")
    .filter(([, , file]) => !NOISE.test(file ?? ""))
    .map(([added, removed, file]) => ({ file: file ?? "", size: Number(added) + Number(removed) }))
    .sort((a, b) => b.size - a.size)[0];
  if (!biggest?.size) return undefined;

  const diff = await git(root, [
    "show",
    "--format=",
    "--unified=0",
    "--no-color",
    "--no-ext-diff",
    "--no-renames",
    hash,
    "--",
    biggest.file,
  ]);
  if (!diff) return undefined;
  const removed: string[] = [];
  const added: string[] = [];
  for (const line of diff.split("\n")) {
    if (line.startsWith("---") || line.startsWith("+++")) continue;
    if (line.startsWith("-")) removed.push(line.slice(1));
    else if (line.startsWith("+")) added.push(line.slice(1));
  }
  return {
    file: path.join(root, biggest.file),
    removed: removed.slice(0, MAX_LINES).map(shorten),
    added: added.slice(0, MAX_LINES).map(shorten),
  };
}

/**
 * The same moments, with each commit that can be found in git carrying its
 * diff. A folder that is not a repository, or a commit that is not there,
 * leaves the moment as it was.
 */
export async function withCommitCode(moments: Moment[]): Promise<Moment[]> {
  const repositories = new Map<string, Promise<Repository | undefined>>();
  return Promise.all(
    moments.map(async (moment) => {
      if (moment.kind !== "commit" || moment.code || !moment.cwd) return moment;
      let found = repositories.get(moment.cwd);
      if (!found) {
        found = repository(moment.cwd);
        repositories.set(moment.cwd, found);
      }
      const repo = await found;
      const commit = repo && match(repo.commits, moment);
      const code = commit && (await change(repo.root, commit.hash));
      return code ? { ...moment, code } : moment;
    }),
  );
}
