// Changes to a video. The agent (through the command line) and the person
// (through the editor) both use these, so a change made either way is the
// same change. Each returns a new project and one sentence saying what
// changed. None of them touches the project it is given.
//
// Removing or trimming a clip closes the gap ("ripple"): later clips move
// up, and a caption over the change gets shorter or longer with it.

import {
  type Clip,
  type Footage,
  LANE_OF,
  LANES,
  type LaneId,
  type Moment,
  type Project,
  SECONDS,
} from "./types.ts";

export class EditError extends Error {}

export interface Change {
  project: Project;
  note: string;
}

const EPSILON = 0.001;
const MIN_LENGTH = 0.5;
const round = (seconds: number) => Math.round(seconds * 10) / 10;

export function duration(project: Project): number {
  return round(Math.max(0, ...project.clips.map((clip) => clip.start + clip.length)));
}

export function time(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = (seconds - minutes * 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${rest}`;
}

function copy(project: Project): Project {
  return structuredClone(project);
}

function find(project: Project, id: string): Clip {
  const clip = project.clips.find((each) => each.id === id);
  if (!clip) {
    const ids = project.clips.map((each) => each.id).join(", ");
    throw new EditError(`There is no clip "${id}". Clips: ${ids || "none"}.`);
  }
  return clip;
}

function nextId(project: Project): string {
  const top = Math.max(0, ...project.clips.map((clip) => Number(clip.id.slice(1)) || 0));
  return `c${top + 1}`;
}

function sort(project: Project): Project {
  project.clips.sort((a, b) => a.start - b.start || LANES.indexOf(a.lane) - LANES.indexOf(b.lane));
  for (const clip of project.clips) {
    clip.start = round(clip.start);
    clip.length = round(clip.length);
  }
  return project;
}

/** What a clip shows, in a few words. */
export function label(project: Project, clip: Clip): string {
  if (clip.text) return clip.text;
  if (clip.footage) return fileName(clip.footage.file);
  const moment = clip.moment ? project.moments[clip.moment] : undefined;
  if (moment?.kind === "commit" && clip.lane === "code" && moment.code) {
    return `Changed ${moment.code.file.split("/").at(-1)} from the commit`;
  }
  return moment?.title ?? clip.lane;
}

function fileName(file: string): string {
  return file.split(/[\\/]/).at(-1) ?? file;
}

/** The most a footage clip can last from its in-point before its file runs out. */
function room(clip: Clip): number {
  return clip.footage ? round(clip.footage.duration - clip.footage.from) : Number.POSITIVE_INFINITY;
}

function overlapping(project: Project, lane: LaneId, start: number, length: number, skip?: string) {
  return project.clips.find(
    (clip) =>
      clip.id !== skip &&
      clip.lane === lane &&
      clip.start < start + length - EPSILON &&
      start < clip.start + clip.length - EPSILON,
  );
}

/** Take the stretch [from, to) out of the video: later clips move up. */
function cutTime(project: Project, from: number, to: number) {
  const gap = to - from;
  project.clips = project.clips.filter((clip) => {
    const end = clip.start + clip.length;
    if (clip.start >= to - EPSILON) {
      clip.start -= gap;
      return true;
    }
    const overlap = Math.min(end, to) - Math.max(clip.start, from);
    if (overlap > EPSILON) clip.length -= overlap;
    // Footage that loses its beginning plays from later in its file.
    if (overlap > EPSILON && clip.footage && from <= clip.start + EPSILON) {
      clip.footage.from = round(clip.footage.from + overlap);
    }
    if (clip.start > from) clip.start = from;
    return clip.length >= MIN_LENGTH - EPSILON;
  });
}

/** Open a stretch of `gap` seconds at `at`: later clips move back. */
function openTime(project: Project, at: number, gap: number) {
  for (const clip of project.clips) {
    const end = clip.start + clip.length;
    if (clip.start >= at - EPSILON) clip.start += gap;
    else if (clip.lane === "captions" && end >= at - EPSILON) clip.length += gap;
  }
}

/** Something else is on screen during this clip, so removing it leaves no gap. */
function covered(project: Project, target: Clip): boolean {
  return project.clips.some(
    (clip) =>
      clip.id !== target.id &&
      clip.lane !== "captions" &&
      clip.start < target.start + target.length - EPSILON &&
      target.start < clip.start + clip.length - EPSILON,
  );
}

export function removeClip(project: Project, id: string): Change {
  const next = copy(project);
  const clip = find(next, id);
  const what = label(next, clip);
  next.clips = next.clips.filter((each) => each !== clip);
  const ripple = clip.lane !== "captions" && !covered(project, clip);
  if (ripple) cutTime(next, clip.start, clip.start + clip.length);
  pruneMoments(next);
  const after = ripple ? `; the video is now ${time(duration(next))} long` : "";
  return { project: sort(next), note: `Removed ${id} (${what})${after}.` };
}

export function trimClip(project: Project, id: string, length: number): Change {
  if (!(length >= MIN_LENGTH)) throw new EditError(`A clip lasts at least ${MIN_LENGTH} s.`);
  const next = copy(project);
  const clip = find(next, id);
  const end = clip.start + clip.length;
  const change = length - clip.length;
  if (Math.abs(change) < EPSILON) return { project: next, note: `${id} is already ${length} s.` };
  if (clip.footage && length > room(clip) + EPSILON) {
    throw new EditError(
      `${id} can last at most ${room(clip)} s: ${fileName(clip.footage.file)} ends there.`,
    );
  }
  if (clip.lane === "captions") {
    const other = overlapping(next, "captions", clip.start, length, id);
    if (other) throw new EditError(`That would run into caption ${other.id}.`);
    clip.length = length;
  } else if (change < 0) {
    clip.length = length;
    const others = next.clips.filter((each) => each !== clip);
    const rest = { ...next, clips: others };
    cutTime(rest, end + change, end);
    next.clips = [clip, ...rest.clips];
  } else {
    openTime({ ...next, clips: next.clips.filter((each) => each !== clip) }, end, change);
    clip.length = length;
  }
  return {
    project: sort(next),
    note: `${id} now lasts ${round(length)} s; the video is ${time(duration(next))} long.`,
  };
}

export function moveClip(project: Project, id: string, start: number, lane?: LaneId): Change {
  if (!(start >= 0)) throw new EditError("A clip cannot start before 0:00.");
  if (lane && !LANES.includes(lane)) throw new EditError(`Lanes are: ${LANES.join(", ")}.`);
  const next = copy(project);
  const clip = find(next, id);
  const to = lane ?? clip.lane;
  const other = overlapping(next, to, start, clip.length, id);
  if (other) {
    throw new EditError(
      `${id} would overlap ${other.id} on the ${to} lane (${time(other.start)}–${time(other.start + other.length)}).`,
    );
  }
  clip.start = start;
  clip.lane = to;
  return { project: sort(next), note: `Moved ${id} to ${time(start)} on the ${to} lane.` };
}

export function splitClip(project: Project, id: string, at: number): Change {
  const next = copy(project);
  const clip = find(next, id);
  const first = at - clip.start;
  const second = clip.start + clip.length - at;
  if (first < MIN_LENGTH - EPSILON || second < MIN_LENGTH - EPSILON) {
    throw new EditError(
      `Split ${id} between ${time(clip.start + MIN_LENGTH)} and ${time(clip.start + clip.length - MIN_LENGTH)}.`,
    );
  }
  const added: Clip = { ...clip, id: nextId(next), start: at, length: second };
  if (clip.footage) added.footage = { ...clip.footage, from: round(clip.footage.from + first) };
  clip.length = first;
  next.clips.push(added);
  return {
    project: sort(next),
    note: `Split ${id} at ${time(at)}; the second half is ${added.id}.`,
  };
}

export function addCaption(project: Project, start: number, length: number, text: string): Change {
  if (!text.trim()) throw new EditError("A caption needs words.");
  if (!(start >= 0) || !(length >= MIN_LENGTH)) {
    throw new EditError(`A caption starts at 0:00 or later and lasts at least ${MIN_LENGTH} s.`);
  }
  const next = copy(project);
  const other = overlapping(next, "captions", start, length);
  if (other) {
    throw new EditError(
      `Caption ${other.id} is already there. Change its words with: text ${other.id}`,
    );
  }
  const id = nextId(next);
  next.clips.push({ id, lane: "captions", start, length, text: text.trim() });
  return { project: sort(next), note: `Added caption ${id} at ${time(start)}: "${text.trim()}".` };
}

export function setText(project: Project, id: string, text: string): Change {
  const next = copy(project);
  const clip = find(next, id);
  if (!text.trim()) {
    if (clip.lane === "captions") throw new EditError("A caption needs words. Remove it instead.");
    delete clip.text;
    return { project: next, note: `${id} shows its moment's own words again.` };
  }
  clip.text = text.trim();
  return { project: next, note: `${id} now reads "${clip.text}".` };
}

/** Put a moment on its lane: at the end, or at `start`, pushing later clips back. */
export function addMoment(project: Project, moment: Moment, start?: number): Change {
  const lane = LANE_OF[moment.kind];
  if (!lane) throw new EditError(`A ${moment.kind} marker cannot be a clip.`);
  const length = SECONDS[moment.kind];
  const next = copy(project);
  const at = start ?? duration(next);
  if (!(at >= 0)) throw new EditError("A clip cannot start before 0:00.");
  if (start !== undefined) openTime(next, at, length);
  const id = nextId(next);
  next.clips.push({ id, lane, start: at, length, moment: moment.id });
  next.moments[moment.id] = moment;
  return {
    project: sort(next),
    note: `Added ${id} (${moment.title}) at ${time(at)} on the ${lane} lane.`,
  };
}

/** Put a video file of the person's own on the footage lane: at the end, or at `at`. */
export function addFootage(
  project: Project,
  file: Omit<Footage, "from">,
  options: { at?: number; from?: number; length?: number } = {},
): Change {
  const from = options.from ?? 0;
  const length = options.length ?? round(file.duration - from);
  const name = fileName(file.file);
  if (!(from >= 0) || !(length >= MIN_LENGTH) || from + length > file.duration + EPSILON) {
    throw new EditError(
      `${name} is ${round(file.duration)} s long: choose a part of it at least ${MIN_LENGTH} s long.`,
    );
  }
  const next = copy(project);
  const at = options.at ?? duration(next);
  if (!(at >= 0)) throw new EditError("A clip cannot start before 0:00.");
  if (options.at !== undefined) openTime(next, at, length);
  const id = nextId(next);
  next.clips.push({ id, lane: "footage", start: at, length, footage: { ...file, from } });
  const part = from ? ` from ${time(from)}` : "";
  return {
    project: sort(next),
    note: `Added ${id} (${name}${part}) at ${time(at)} on the footage lane; the video is now ${time(duration(next))} long.`,
  };
}

function pruneMoments(project: Project) {
  const used = new Set(project.clips.map((clip) => clip.moment).filter(Boolean));
  for (const id of Object.keys(project.moments)) if (!used.has(id)) delete project.moments[id];
}

/** Check a project read from disk, with a sentence a person can act on. */
export function validate(value: unknown): Project {
  const project = value as Project;
  if (project?.format !== "diffreel/1") throw new EditError("This is not a Diffreel video file.");
  if (!Array.isArray(project.clips)) throw new EditError("The video file has no clip list.");
  if (project.endCard !== undefined && typeof project.endCard !== "boolean") {
    throw new EditError("endCard must be true or false.");
  }
  const ids = new Set<string>();
  for (const clip of project.clips) {
    if (ids.has(clip.id)) throw new EditError(`Two clips are both called ${clip.id}.`);
    ids.add(clip.id);
    if (!LANES.includes(clip.lane)) throw new EditError(`${clip.id} is on an unknown lane.`);
    if (!(clip.start >= 0) || !(clip.length > 0)) throw new EditError(`${clip.id} has a bad time.`);
    const footage = clip.footage;
    if (clip.lane === "footage" && !(typeof footage?.file === "string" && footage.from >= 0)) {
      throw new EditError(`${clip.id} is footage but names no file.`);
    }
    if (clip.moment && !project.moments?.[clip.moment]) {
      throw new EditError(`${clip.id} points at a moment the file does not have.`);
    }
  }
  return project;
}
