// Undo and redo. Every change to a video, by the agent or by hand, is one
// step in a history kept beside the video. Undo walks back through it; redo
// walks forward again until a new edit drops the steps that were undone.

import { type Change, duration, EditError, time } from "./edit.ts";
import type { Project } from "./types.ts";

export interface Step {
  /** The sentence the edit printed. */
  note: string;
  /** When it was made, as an ISO time. */
  at: string;
  before: Project;
  after: Project;
}

export interface History {
  format: "diffreel-history/1";
  /** Oldest first. */
  done: Step[];
  /** The last one undone is last. */
  undone: Step[];
}

export function emptyHistory(): History {
  return { format: "diffreel-history/1", done: [], undone: [] };
}

/** What a step did, without the clause about the length it left the video. */
function what(step: Step): string {
  return (step.note.split("; ")[0] ?? step.note).replace(/\.$/, "");
}

/** The history with this edit added. An edit that changed nothing is not a step. */
export function record(
  history: History,
  before: Project,
  change: Change,
  at = new Date(),
): History {
  if (JSON.stringify(before) === JSON.stringify(change.project)) return history;
  const step = { note: change.note, at: at.toISOString(), before, after: change.project };
  return { ...history, done: [...history.done, step], undone: [] };
}

export function undo(history: History): Change & { history: History } {
  const step = history.done.at(-1);
  if (!step) throw new EditError("There is nothing to undo.");
  return {
    project: step.before,
    note: `Undid: ${what(step)}. The video is ${time(duration(step.before))} long.`,
    history: { ...history, done: history.done.slice(0, -1), undone: [...history.undone, step] },
  };
}

export function redo(history: History): Change & { history: History } {
  const step = history.undone.at(-1);
  if (!step) throw new EditError("There is nothing to redo.");
  return {
    project: step.after,
    note: `Redid: ${what(step)}. The video is ${time(duration(step.after))} long.`,
    history: { ...history, done: [...history.done, step], undone: history.undone.slice(0, -1) },
  };
}
