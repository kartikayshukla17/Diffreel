// Makes the first cut of a video from a session's moments, with no model.
//
// A session is a run of turns: the person asks, then the agent edits, runs
// commands and tests, and commits. Each turn becomes a short scene: the ask,
// its biggest edits, the test that settled it and the commit. Turns are
// scored, the best ones that fit the length are kept, and they play in the
// order they happened.

import { type Clip, LANE_OF, type LaneId, type Moment, type Project, SECONDS } from "./types.ts";

export interface DraftOptions {
  name: string;
  sessions: { id: string; path: string }[];
  /** Seconds the video should run, at most. */
  length?: number;
  size?: { width: number; height: number };
  fps?: number;
}

interface Scene {
  ask?: Moment;
  /** Each moment shown, and its lane, in order. */
  picks: { moment: Moment; lane: LaneId }[];
  score: number;
  seconds: number;
}

const round = (seconds: number) => Math.round(seconds * 10) / 10;

function codeSize(moment: Moment): number {
  return (moment.code?.removed.length ?? 0) + (moment.code?.added.length ?? 0);
}

/** Seconds a clip gets: a commit's diff on the code lane plays as long as an edit. */
function length(pick: { moment: Moment; lane: LaneId }): number {
  return pick.lane === "code" ? SECONDS.edit : SECONDS[pick.moment.kind];
}

/** Split moments into turns, each starting at something the person asked. */
function turns(moments: Moment[]): Moment[][] {
  const out: Moment[][] = [];
  let current: Moment[] = [];
  for (const moment of moments) {
    if (moment.kind === "ask" && current.length) {
      out.push(current);
      current = [];
    }
    current.push(moment);
  }
  if (current.length) out.push(current);
  return out;
}

/** The moments that tell one turn's story, and how much the turn is worth. */
function scene(turn: Moment[]): Scene {
  const ask = turn[0]?.kind === "ask" ? turn[0] : undefined;
  const edits = turn.filter((moment) => moment.kind === "edit" && codeSize(moment) > 0);
  const tests = turn.filter((moment) => moment.kind === "test" && moment.ok !== undefined);
  const commits = turn.filter((moment) => moment.kind === "commit");

  const picks = new Set<Moment>();
  let score = 0;
  if (ask) {
    picks.add(ask);
    score += 1;
  }

  // The two biggest edits, in different files where possible.
  const byFile = new Map<string, Moment>();
  for (const edit of [...edits].sort((a, b) => codeSize(b) - codeSize(a))) {
    const file = edit.code?.file ?? "";
    if (!byFile.has(file)) byFile.set(file, edit);
  }
  for (const edit of [...byFile.values()].slice(0, 2)) {
    picks.add(edit);
    score += 2;
  }

  // A failure that a later run fixed is the best story there is.
  const lastTest = tests.at(-1);
  const failed = tests.find((test) => test.ok === false);
  if (failed && lastTest?.ok && failed !== lastTest) {
    picks.add(failed);
    score += 3;
  }
  if (lastTest) {
    picks.add(lastTest);
    score += lastTest.ok ? 3 : 2;
  }

  const commit = commits.at(-1);
  if (commit) {
    picks.add(commit);
    score += 3;
  }
  // Work done through the shell has no edits; the commit's diff from git shows it.
  const commitCode = !edits.length && commit && codeSize(commit) > 0 ? commit : undefined;
  if (commitCode) score += 2;

  if (picks.size === (ask ? 1 : 0)) {
    const web = turn.find((moment) => moment.kind === "web");
    if (web) {
      picks.add(web);
      score += 1;
    }
  }

  const ordered = turn
    .filter((moment) => picks.has(moment))
    .flatMap((moment) => {
      const lane = LANE_OF[moment.kind];
      if (!lane) return [];
      const own = { moment, lane };
      return moment === commitCode ? [{ moment, lane: "code" as const }, own] : [own];
    });
  const seconds = ordered.reduce((sum, pick) => sum + length(pick), 0);
  return { ask, picks: ordered, score, seconds };
}

/** A caption from what the person asked: their own words, kept short. */
export function captionFor(ask: Moment): string {
  const text = ask.title.replace(/\s+/g, " ").trim();
  const sentence = text.charAt(0).toUpperCase() + text.slice(1);
  return sentence.length > 60 ? `${sentence.slice(0, 59).trimEnd()}…` : sentence;
}

export function draft(moments: Moment[], options: DraftOptions): Project {
  const limit = options.length ?? 60;
  const scenes = turns(moments)
    .map(scene)
    .filter((each) => each.picks.length > 1 || (each.picks.length === 1 && !each.ask));

  // Keep the best scenes that fit, then put them back in order.
  const ranked = scenes.map((each, index) => ({ each, index }));
  ranked.sort((a, b) => b.each.score - a.each.score || a.index - b.index);
  const kept = new Set<number>();
  let total = 0;
  for (const { each, index } of ranked) {
    if (total + each.seconds > limit) continue;
    kept.add(index);
    total += each.seconds;
  }
  // One scene longer than the whole video: keep its start.
  if (!kept.size && ranked[0]) kept.add(ranked[0].index);

  const clips: Clip[] = [];
  const used: Record<string, Moment> = {};
  let at = 0;
  let next = 1;
  for (const [index, each] of scenes.entries()) {
    if (!kept.has(index)) continue;
    const from = at;
    for (const pick of each.picks) {
      const seconds = length(pick);
      if (at + seconds > limit) break;
      clips.push({
        id: `c${next++}`,
        lane: pick.lane,
        start: round(at),
        length: seconds,
        moment: pick.moment.id,
      });
      used[pick.moment.id] = pick.moment;
      at += seconds;
    }
    if (each.ask && at > from) {
      clips.push({
        id: `c${next++}`,
        lane: "captions",
        start: round(from),
        length: round(at - from),
        text: captionFor(each.ask),
      });
    }
  }

  return {
    format: "diffreel/1",
    name: options.name,
    size: options.size ?? { width: 1920, height: 1080 },
    fps: options.fps ?? 30,
    sessions: options.sessions,
    moments: used,
    clips: clips.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id)),
  };
}

/**
 * How many scenes in the video show no code although their turn ran shell
 * commands: whatever those commands changed was never committed, so git has
 * no diff to show.
 */
export function scenesWithoutCode(moments: Moment[], project: Project): number {
  const shownOn = new Map<string, Set<string>>();
  for (const clip of project.clips) {
    if (!clip.moment) continue;
    const lanes = shownOn.get(clip.moment) ?? new Set<string>();
    lanes.add(clip.lane);
    shownOn.set(clip.moment, lanes);
  }
  return turns(moments).filter((turn) => {
    const inVideo = turn.some((moment) => shownOn.has(moment.id));
    const code = turn.some((moment) => shownOn.get(moment.id)?.has("code"));
    const shell = turn.some((moment) => moment.kind === "command" || moment.kind === "commit");
    return inVideo && shell && !code;
  }).length;
}
