#!/usr/bin/env node
// diffreel: make and edit videos of coding sessions from the command line.
// Your own agent (Claude Code, Codex) calls this; so can you.

import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { END_CARD, SHAPES, type Shape } from "../app/editor/core/composition.ts";
import { draft, scenesWithoutCode } from "../app/editor/core/draft.ts";
import {
  addCaption,
  addFootage,
  addMoment,
  type Change,
  duration,
  EditError,
  label,
  moveClip,
  removeClip,
  setText,
  splitClip,
  time,
  trimClip,
} from "../app/editor/core/edit.ts";
import { ExportError, exportPath, exportVideo } from "../app/editor/core/export.server.ts";
import { probeFootage } from "../app/editor/core/footage.server.ts";
import {
  allowSecret,
  hideSecret,
  markSeen,
  secretsIn,
  waiting,
} from "../app/editor/core/secrets.ts";
import { findSession, listSessions, readMoments } from "../app/editor/core/sessions.server.ts";
import {
  applyChange,
  clearHistory,
  loadVideo,
  saveVideo,
  step,
} from "../app/editor/core/store.server.ts";
import {
  LANES,
  type LaneId,
  type Moment,
  type MomentKind,
  type Project,
} from "../app/editor/core/types.ts";
import { serveEditor } from "../app/editor/server/serve.server.ts";

const HELP = `diffreel: make and edit videos of coding sessions

Find what to cut
  diffreel sessions                       this folder's sessions, newest first
  diffreel moments <session> [--kind ask,edit,test,commit] [--find words] [--json]

Make a video
  diffreel new <session>... [--length 60] [--name "Fix the login bug"] [--out file]
                                          a first cut from the session's best moments

Look at it
  diffreel show <video> [--json]          every clip, with its time and lane

Change it (each prints what changed)
  diffreel remove <video> <clip>          take a clip out and close the gap
  diffreel trim <video> <clip> <seconds>  make a clip longer or shorter
  diffreel move <video> <clip> <time> [--lane code]
  diffreel split <video> <clip> <time>
  diffreel caption <video> <time> <seconds> <words...>
  diffreel text <video> <clip> <words...> change the words a clip shows
  diffreel add <video> <moment> [--at <time>]
                                          a moment from the session, at the end or at a time
  diffreel footage add <video> <file> [--at <time>] [--from <time>] [--length <seconds>]
                                          a screen recording, camera clip or title card of your
                                          own, with its sound; --from and --length pick a part
  diffreel undo <video>                   take back the last change, by anyone
  diffreel redo <video>                   put back the last change undone

Watch and edit it
  diffreel open <video> [--no-browser]    the editor in your browser; it follows every change
                                          and stops when you close the page

Check what it hides
  diffreel secrets <video>                keys, passwords, emails and the like the video shows,
                                          each drawn as dots. Export waits until you've seen it
  diffreel secrets <video> --allow <id>   show one as it is, on purpose (--hide <id> to undo)

Make the file
  diffreel export <video> [--size 16:9|1:1|9:16] [--no-end-card]
                                          an MP4 next to the video file, made on this machine.
                                          Square and tall ones are named -1x1 and -9x16.
                                          It ends with a 2-second "Made with Diffreel" card;
                                          --no-end-card turns it off for this video, --end-card on

<session> is a session id, its first few characters, or a .jsonl path.
<video> is a .diffreel.json file, or its name in ./videos.
Times are seconds (65.5) or minutes:seconds (1:05.5).
Lanes: ${LANES.join(", ")}.`;

// --- Helpers ---------------------------------------------------------------

function fail(message: string): never {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function seconds(value: string | undefined, what: string): number {
  if (value === undefined) fail(`Give the ${what}.\n\n${HELP}`);
  const parts = value.split(":").map(Number);
  const total =
    parts.length === 2 ? (parts[0] ?? 0) * 60 + (parts[1] ?? 0) : (parts[0] ?? Number.NaN);
  if (!Number.isFinite(total) || parts.length > 2)
    fail(`"${value}" is not a time. Try 65.5 or 1:05.5.`);
  return total;
}

function slug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(" ")
      .slice(0, 6)
      .join("-") || "video"
  );
}

function videoPath(ref: string | undefined): string {
  if (!ref) fail(`Give the video file.\n\n${HELP}`);
  if (existsSync(ref)) return path.resolve(ref);
  const named = path.resolve("videos", `${ref.replace(/\.diffreel\.json$/, "")}.diffreel.json`);
  if (existsSync(named)) return named;
  fail(`No video at "${ref}". Make one with: diffreel new <session>`);
}

async function load(file: string): Promise<Project> {
  try {
    return await loadVideo(file);
  } catch (error) {
    if (error instanceof EditError) fail(`${file}: ${error.message}`);
    throw error;
  }
}

function clock(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "--:--"
    : date.toLocaleString("en-GB", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

/** A path from this folder, or the full path when it is outside it. */
function shownPath(file: string): string {
  const relative = path.relative(cwd, file);
  return relative.startsWith("..") ? file : relative;
}

function megabytes(bytes: number): string {
  return bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.ceil(bytes / 1e3)} KB`;
}

function printProject(project: Project) {
  const { width, height } = project.size;
  console.log(
    `"${project.name}" · ${time(duration(project))} · ${width}×${height} · ${project.clips.length} clips`,
  );
  if (!project.clips.length)
    return console.log("No clips. Add one with: diffreel add <video> <moment>");
  console.log(`${"time".padEnd(17)}${"lane".padEnd(10)}${"clip".padEnd(6)}shows`);
  for (const clip of project.clips) {
    const span = `${time(clip.start)}–${time(clip.start + clip.length)}`;
    const moment = clip.moment ? project.moments[clip.moment] : undefined;
    const state = moment?.ok === false ? " (failed)" : moment?.ok ? " (passed)" : "";
    const shown = moment?.kind === "test" || moment?.kind === "command" ? state : "";
    console.log(
      `${span.padEnd(17)}${clip.lane.padEnd(10)}${clip.id.padEnd(6)}${label(project, clip)}${shown}`,
    );
  }
}

/** The address in the person's own browser. */
function openBrowser(address: string) {
  const [program, ...rest] =
    process.platform === "darwin"
      ? ["open"]
      : process.platform === "win32"
        ? ["cmd", "/c", "start", '""']
        : ["xdg-open"];
  spawn(program ?? "open", [...rest, address], { stdio: "ignore", detached: true }).unref();
}

// --- Commands --------------------------------------------------------------

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  allowNegative: true,
  options: {
    "end-card": { type: "boolean" },
    browser: { type: "boolean" },
    kind: { type: "string" },
    find: { type: "string" },
    json: { type: "boolean" },
    length: { type: "string" },
    name: { type: "string" },
    out: { type: "string" },
    lane: { type: "string" },
    at: { type: "string" },
    allow: { type: "string" },
    from: { type: "string" },
    size: { type: "string" },
    hide: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});

const [command, ...args] = positionals;
const cwd = process.cwd();

async function edit(change: (project: Project) => Change) {
  const file = videoPath(args[0]);
  const project = await load(file);
  try {
    const result = change(project);
    await applyChange(file, project, result);
    console.log(result.note);
  } catch (error) {
    if (error instanceof EditError) fail(error.message);
    throw error;
  }
}

async function main() {
  if (!command || flags.help || command === "help") return console.log(HELP);

  if (command === "sessions") {
    const sessions = await listSessions(cwd);
    if (!sessions.length) {
      return console.log(
        `No Claude Code sessions for ${cwd}.\nRun diffreel from the folder you worked in.`,
      );
    }
    for (const session of sessions) {
      const when = session.started ? clock(session.started) : clock(session.modified.toISOString());
      console.log(
        `${session.id.slice(0, 8)}  ${when.padEnd(16)}  ${megabytes(session.bytes).padStart(8)}  ${session.firstAsk ?? "(no prompt)"}`,
      );
    }
    return;
  }

  if (command === "moments") {
    if (!args[0]) fail(`Give a session.\n\n${HELP}`);
    const moments = await readMoments(await findSession(args[0], cwd));
    const kinds = new Set((flags.kind ?? "ask,edit,test,commit,web").split(",") as MomentKind[]);
    const words = flags.find?.toLowerCase();
    const shown = moments.filter(
      (moment) =>
        kinds.has(moment.kind) &&
        (!words || `${moment.title}\n${moment.detail ?? ""}`.toLowerCase().includes(words)),
    );
    if (flags.json) return console.log(JSON.stringify(shown, null, 2));
    const compactions = moments.filter((moment) => moment.kind === "compact").length;
    console.log(
      `${moments.length} moments, ${shown.length} shown${compactions ? `; compacted ${compactions} times, nothing lost` : ""}`,
    );
    for (const moment of shown) {
      const state = moment.ok === false ? " ✗" : moment.ok ? " ✓" : "";
      console.log(
        `${moment.id}  ${clock(moment.at)}  ${moment.kind.padEnd(7)}${moment.title}${state}`,
      );
    }
    return;
  }

  if (command === "new") {
    if (!args.length) fail(`Give at least one session.\n\n${HELP}`);
    const files = await Promise.all(args.map((ref) => findSession(ref, cwd)));
    const all: Moment[] = [];
    for (const file of files) all.push(...(await readMoments(file)));
    all.sort((a, b) => a.at.localeCompare(b.at));
    const length = flags.length ? seconds(flags.length, "length") : 60;
    const first = all.find((moment) => moment.kind === "ask");
    const name = flags.name ?? first?.title.slice(0, 60) ?? "Untitled video";
    const project = draft(all, {
      name,
      length,
      sessions: files.map((file) => ({ id: path.basename(file, ".jsonl"), path: file })),
    });
    let out = flags.out
      ? path.resolve(flags.out)
      : path.resolve("videos", `${slug(name)}.diffreel.json`);
    for (let n = 2; !flags.out && existsSync(out); n++) {
      out = path.resolve("videos", `${slug(name)}-${n}.diffreel.json`);
    }
    await saveVideo(out, project);
    await clearHistory(out);
    console.log(`Made ${shownPath(out)} from ${all.length} moments.`);
    const codeless = scenesWithoutCode(all, project);
    if (codeless === 1) {
      console.log(
        "1 scene shows no code: its changes went through shell commands and were never committed.",
      );
    } else if (codeless > 1) {
      console.log(
        `${codeless} scenes show no code: their changes went through shell commands and were never committed.`,
      );
    }
    console.log("");
    return printProject(project);
  }

  if (command === "show") {
    const project = await load(videoPath(args[0]));
    return flags.json ? console.log(JSON.stringify(project, null, 2)) : printProject(project);
  }

  if (command === "remove") return edit((project) => removeClip(project, args[1] ?? ""));
  if (command === "trim") {
    return edit((project) => trimClip(project, args[1] ?? "", seconds(args[2], "new length")));
  }
  if (command === "move") {
    const lane = flags.lane as LaneId | undefined;
    return edit((project) => moveClip(project, args[1] ?? "", seconds(args[2], "time"), lane));
  }
  if (command === "split") {
    return edit((project) => splitClip(project, args[1] ?? "", seconds(args[2], "time")));
  }
  if (command === "caption") {
    return edit((project) =>
      addCaption(
        project,
        seconds(args[1], "start"),
        seconds(args[2], "length"),
        args.slice(3).join(" "),
      ),
    );
  }
  if (command === "text")
    return edit((project) => setText(project, args[1] ?? "", args.slice(2).join(" ")));

  if (command === "add") {
    const file = videoPath(args[0]);
    const project = await load(file);
    const id = args[1];
    if (!id) fail("Give a moment id. Find one with: diffreel moments <session>");
    let moment: Moment | undefined;
    for (const session of project.sessions) {
      moment = (await readMoments(session.path)).find((each) => each.id === id);
      if (moment) break;
    }
    if (!moment) fail(`No moment "${id}" in this video's sessions.`);
    const at = flags.at === undefined ? undefined : seconds(flags.at, "time");
    try {
      const result = addMoment(project, moment, at);
      await applyChange(file, project, result);
      return console.log(result.note);
    } catch (error) {
      if (error instanceof EditError) fail(error.message);
      throw error;
    }
  }

  if (command === "footage") {
    if (args[0] !== "add") fail(`Try: diffreel footage add <video> <file>\n\n${HELP}`);
    const file = videoPath(args[1]);
    const given = args[2];
    if (!given) fail("Give the video file of your own to add.");
    const at = flags.at === undefined ? undefined : seconds(flags.at, "time");
    const from = flags.from === undefined ? undefined : seconds(flags.from, "in-point");
    const length = flags.length === undefined ? undefined : seconds(flags.length, "length");
    const project = await load(file);
    try {
      const found = path.resolve(given);
      const { duration: fileLength, audio } = await probeFootage(found, given);
      const relative = path.relative(path.dirname(file), found);
      const result = addFootage(
        project,
        { file: relative, duration: fileLength, audio },
        { at, from, length },
      );
      await applyChange(file, project, result);
      return console.log(result.note);
    } catch (error) {
      if (error instanceof EditError) fail(error.message);
      throw error;
    }
  }

  if (command === "undo" || command === "redo") {
    const file = videoPath(args[0]);
    try {
      return console.log((await step(file, command)).note);
    } catch (error) {
      if (error instanceof EditError) fail(error.message);
      throw error;
    }
  }

  if (command === "secrets") {
    if (flags.allow) return edit((project) => allowSecret(project, flags.allow ?? ""));
    if (flags.hide) return edit((project) => hideSecret(project, flags.hide ?? ""));
    const file = videoPath(args[0]);
    const project = await load(file);
    const list = secretsIn(project);
    if (!list.length) return console.log("The video shows nothing that looks secret.");
    const some = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
    const anyAllowed = list.some((each) => each.allowed);
    console.log(
      `${some(list.length, "secret")}, drawn as dots in the video${anyAllowed ? " unless let through" : ""}:`,
    );
    for (const each of list) {
      console.log(
        `${each.id}  ${each.kind.padEnd(14)}${each.preview.padEnd(10)}${some(each.count, "place")}: ${each.clips.join(", ")}${each.allowed ? "  let through" : ""}`,
      );
    }
    console.log(`\nLet one through on purpose with: diffreel secrets ${args[0]} --allow <id>`);
    console.log(`Hide it again with: diffreel secrets ${args[0]} --hide <id>`);
    return saveVideo(file, markSeen(project));
  }

  if (command === "open") {
    const file = videoPath(args[0]);
    await load(file);
    const idle = Number(process.env.DIFFREEL_IDLE) || undefined;
    const editor = await serveEditor(file, { idle });
    console.log(
      `Editor open at ${editor.address} for ${shownPath(file)}. Close the page to stop it.`,
    );
    if (flags.browser !== false) openBrowser(editor.address);
    process.on("SIGINT", () => editor.close());
    await editor.closed;
    return console.log("Editor closed.");
  }

  if (command === "export") {
    const file = videoPath(args[0]);
    const shape = (flags.size ?? "16:9") as Shape;
    if (!(shape in SHAPES))
      fail(`"${flags.size}" is not a size. Sizes: ${Object.keys(SHAPES).join(", ")}.`);
    let project = await load(file);
    const wanted = flags["end-card"];
    if (wanted !== undefined && wanted !== (project.endCard !== false)) {
      const before = project;
      project = { ...project, endCard: wanted };
      await applyChange(file, before, {
        project,
        note: `Turned the end card ${wanted ? "on" : "off"}.`,
      });
    }
    const held = waiting(project);
    if (held) {
      fail(
        `Export waits until you've seen what it will hide: ${held}, drawn as dots. See ${held.startsWith("1 ") ? "it" : "them"} with: diffreel secrets ${args[0]}`,
      );
    }
    const out = exportPath(file, shape);
    let shown = -1;
    const progress = (percent: number) => {
      const step = Math.floor(percent / 10) * 10;
      if (process.stderr.isTTY) process.stderr.write(`\rExporting… ${Math.floor(percent)}%`);
      else if (step > shown) process.stderr.write(`Exporting… ${step}%\n`);
      shown = Math.max(shown, step);
    };
    try {
      await exportVideo(project, out, progress, shape);
    } catch (error) {
      if (process.stderr.isTTY) process.stderr.write("\n");
      if (error instanceof ExportError) fail(error.message);
      throw error;
    }
    if (process.stderr.isTTY) process.stderr.write("\n");
    const { width, height } = SHAPES[shape];
    return console.log(
      `Exported ${shownPath(out)} (${time(duration(project))}${project.endCard === false ? "" : ` and the ${END_CARD}-second end card`}, ${width}×${height}, ${project.fps} fps).`,
    );
  }

  fail(`"${command}" is not a diffreel command.\n\n${HELP}`);
}

main().catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
