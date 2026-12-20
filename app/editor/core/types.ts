// The Diffreel project file. One video is one JSON file in this shape: the
// command line, the agent and the editor screen all read and write it.

export const LANES = [
  "chat",
  "code",
  "terminal",
  "browser",
  "footage",
  "voice",
  "captions",
] as const;
export type LaneId = (typeof LANES)[number];

export type MomentKind =
  "ask" | "reply" | "edit" | "command" | "test" | "commit" | "web" | "compact";

/** One thing that happened in a session: something worth a clip, or a marker. */
export interface Moment {
  /** Stable across reads of the same file: taken from the log entry or tool call id. */
  id: string;
  session: string;
  /** ISO time from the log. */
  at: string;
  kind: MomentKind;
  /** One line, for lists and captions. */
  title: string;
  /** A few lines of supporting text: the command's output, the reply, the prompt. */
  detail?: string;
  /** The folder the agent was working in, from the log. */
  cwd?: string;
  /** For commands, tests and commits: what was run. */
  command?: string;
  /** For tests and commands: did it pass. */
  ok?: boolean;
  /** For edits: the file and the lines that changed, capped in length. */
  code?: { file: string; removed: string[]; added: string[] };
}

export interface Clip {
  id: string;
  lane: LaneId;
  /** Seconds from the start of the video. */
  start: number;
  /** Seconds. */
  length: number;
  /** The moment this clip shows. Captions have none. */
  moment?: string;
  /** Words shown in place of the moment's title. Captions always have it. */
  text?: string;
  /** For the footage lane: a video file of the person's own, and the part of it that plays. */
  footage?: Footage;
}

export interface Footage {
  /** The file, from the folder the video file is in. */
  file: string;
  /** Seconds into the file where the clip starts playing. */
  from: number;
  /** How long the whole file is, in seconds. */
  duration: number;
  /** Whether the file has sound. */
  audio: boolean;
}

export interface Project {
  format: "diffreel/1";
  name: string;
  size: { width: number; height: number };
  fps: number;
  sessions: { id: string; path: string }[];
  /** Only the moments clips use, so the file stands alone. */
  moments: Record<string, Moment>;
  clips: Clip[];
  /** The "Made with Diffreel" card after the video, added at export. On unless false. */
  endCard?: boolean;
  /** Secrets, by id: those let through on purpose, and those someone has seen listed. */
  secrets?: { allowed?: string[]; seen?: string[] };
}

/** Which lane a moment lands on. */
export const LANE_OF: Record<MomentKind, LaneId | null> = {
  ask: "chat",
  reply: "chat",
  edit: "code",
  command: "terminal",
  test: "terminal",
  commit: "terminal",
  web: "browser",
  compact: null,
};

/** Seconds a clip of each kind gets in a draft. */
export const SECONDS: Record<MomentKind, number> = {
  ask: 3,
  reply: 3,
  edit: 5,
  command: 2.5,
  test: 3,
  commit: 2.5,
  web: 3,
  compact: 0,
};

// --- Agents ----------------------------------------------------------------

export type AgentId = "claude-code";

export interface SessionInfo {
  id: string;
  agent: AgentId;
  path: string;
  bytes: number;
  modified: Date;
  started?: string;
  firstAsk?: string;
}

/** One coding agent's sessions: how to list, find and read them. */
export interface Agent {
  id: AgentId;
  name: string;
  /** Sessions worked in this folder, newest first. */
  list(cwd: string): Promise<SessionInfo[]>;
  /** The log for a session id or its start, or undefined. Throws when the start is ambiguous. */
  find(ref: string, cwd: string): Promise<string | undefined>;
  /** Every moment in a session log, in order. */
  read(file: string): Promise<Moment[]>;
}
