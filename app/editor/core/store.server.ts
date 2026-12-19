// Reading and writing a video file and its history. The command line and the
// editor's server both change videos through here, so every change, by the
// agent or by hand, lands in the same file and the same history.

import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { type Change, EditError, validate } from "./edit.ts";
import { emptyHistory, type History, record, redo, undo } from "./history.ts";
import type { Project } from "./types.ts";

/** A video file, checked. Throws EditError with the reason when it can't be used. */
export async function loadVideo(file: string): Promise<Project> {
  let value: unknown;
  try {
    value = JSON.parse(await readFile(file, "utf8"));
  } catch {
    throw new EditError("It could not be read as JSON.");
  }
  return validate(value);
}

/** Write the whole file at once, so a reader never sees half of it. */
async function write(file: string, value: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`);
  await rename(temporary, file);
}

export function saveVideo(file: string, project: Project): Promise<void> {
  return write(file, project);
}

/** The video's history of changes: a hidden file beside it. */
export function historyPath(file: string): string {
  const name = path.basename(file).replace(/(\.diffreel)?\.json$/, "");
  return path.join(path.dirname(file), `.${name}.history.json`);
}

export async function loadHistory(file: string): Promise<History> {
  try {
    const history = JSON.parse(await readFile(historyPath(file), "utf8")) as History;
    if (history.format === "diffreel-history/1") return history;
  } catch {}
  return emptyHistory();
}

/** Start a video's history again, for a video made afresh. */
export function clearHistory(file: string): Promise<void> {
  return rm(historyPath(file), { force: true });
}

/** Save a change to the video and add it to the video's history. */
export async function applyChange(file: string, before: Project, change: Change): Promise<void> {
  await saveVideo(file, change.project);
  await write(historyPath(file), record(await loadHistory(file), before, change));
}

/** Undo or redo the video's last step. Throws EditError when there is none. */
export async function step(file: string, which: "undo" | "redo"): Promise<Change> {
  const result = (which === "undo" ? undo : redo)(await loadHistory(file));
  await saveVideo(file, result.project);
  await write(historyPath(file), result.history);
  return { project: result.project, note: result.note };
}
