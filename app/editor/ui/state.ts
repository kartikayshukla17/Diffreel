// The page's link to the editor server: the video as it is now, from the
// server's event stream, and a way to send it a change.

import { useEffect, useState } from "react";
import type { SecretKind } from "../core/secrets.ts";
import type { Project } from "../core/types.ts";

/** A secret the video hides, as the page is told of it: never its value. */
export interface Secret {
  id: string;
  kind: SecretKind;
  preview: string;
  clips: string[];
  allowed: boolean;
}

export interface EditorState {
  /** The video, with its secrets already drawn as dots. */
  project?: Project;
  secrets: Secret[];
  /** Secrets no one has seen listed yet. Export waits until there are none. */
  unseen: number;
  changes: { note: string; at: string }[];
  canRedo: boolean;
  error?: string;
  /** Export, while it runs and after. */
  exporting?: { percent: number };
  exported?: { path: string };
  exportError?: string;
}

export type Connection = "opening" | "open" | "closed";

export interface Live {
  state?: EditorState;
  connection: Connection;
  /** Goes up by one each time the video changes, so the player knows to reload. */
  version: number;
}

export function useLive(): Live {
  const [live, setLive] = useState<Live>({ connection: "opening", version: 0 });
  useEffect(() => {
    const source = new EventSource("/api/events");
    let last = "";
    source.onmessage = (event) => {
      const state = JSON.parse(event.data) as EditorState;
      const video = JSON.stringify(state.project ?? null);
      setLive((now) => ({
        state,
        connection: "open",
        version: video === last ? now.version : now.version + 1,
      }));
      last = video;
    };
    source.onerror = () => {
      // The server stops when the editor is closed elsewhere, or was stopped.
      if (source.readyState === EventSource.CLOSED)
        setLive((now) => ({ ...now, connection: "closed" }));
    };
    return () => source.close();
  }, []);
  return live;
}

export type Answer = { note: string; error?: undefined } | { error: string; note?: undefined };

/** Send a change to the server; it answers with the sentence the command would print. */
export async function send(
  route: "edit" | "undo" | "redo" | "export" | "seen",
  body: object = {},
): Promise<Answer> {
  try {
    const response = await fetch(`/api/${route}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await response.json()) as Answer;
  } catch {
    return { error: "The editor's server stopped. Run diffreel open again." };
  }
}

/** Send a video file of the person's own to be kept beside the video and added at `at`. */
export async function upload(file: File, at: number): Promise<Answer> {
  try {
    const response = await fetch(
      `/api/footage?name=${encodeURIComponent(file.name)}&at=${Math.round(at * 10) / 10}`,
      { method: "POST", headers: { "content-type": "application/octet-stream" }, body: file },
    );
    return (await response.json()) as Answer;
  } catch {
    return { error: "The editor's server stopped. Run diffreel open again." };
  }
}
