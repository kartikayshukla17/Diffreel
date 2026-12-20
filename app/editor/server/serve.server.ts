// The editor's server: a small local server that `diffreel open` starts.
// It serves the built editor page, reads and writes the video through the
// core, and tells open pages when the file changed. It stops when the last
// page closes.

import { createReadStream, createWriteStream, watch } from "node:fs";
import { mkdir, readFile, rm, stat } from "node:fs/promises";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { composition, FONTS, footageName, SHAPES, type Shape } from "../core/composition.ts";
import {
  addCaption,
  addFootage,
  type Change,
  EditError,
  moveClip,
  removeClip,
  setText,
  splitClip,
  trimClip,
} from "../core/edit.ts";
import { exportPath, exportVideo } from "../core/export.server.ts";
import { probeFootage } from "../core/footage.server.ts";
import {
  allowSecret,
  hide,
  hideSecret,
  markSeen,
  type SecretKind,
  secretsIn,
  waiting,
} from "../core/secrets.ts";
import {
  applyChange,
  historyPath,
  loadHistory,
  loadVideo,
  saveVideo,
  step,
} from "../core/store.server.ts";
import { LANES, type LaneId, type Project } from "../core/types.ts";
import { type Bundle, bundleEditor } from "./bundle.server.ts";

export interface EditorOptions {
  /** 0, the default, takes any free port. */
  port?: number;
  /** Milliseconds to wait after the last page closes, so a reload doesn't stop the server. */
  idle?: number;
}

export interface Editor {
  address: string;
  /** Settles when the server has stopped. */
  closed: Promise<void>;
  close(): void;
}

/** What a page is told whenever the video or its history changes. */
interface State {
  /** The video with its secrets drawn as dots, as the player shows it. */
  project?: Project;
  /** What the video hides, never with the values themselves. */
  secrets: { id: string; kind: SecretKind; preview: string; clips: string[]; allowed: boolean }[];
  /** How many secrets no one has seen listed yet. Export waits for none. */
  unseen: number;
  /** Newest first. */
  changes: { note: string; at: string }[];
  canRedo: boolean;
  /** Why the file on disk can't be shown; the last good video stays. */
  error?: string;
  exporting?: { percent: number };
  exported?: { path: string };
  exportError?: string;
}

/** A hand edit from the page, named as the command names it. */
type Edit =
  | { edit: "trim"; clip: string; length: number }
  | { edit: "move"; clip: string; start: number; lane?: LaneId }
  | { edit: "split"; clip: string; at: number }
  | { edit: "remove"; clip: string }
  | { edit: "text"; clip: string; text: string }
  | { edit: "caption"; start: number; length: number; text: string }
  | { edit: "allow" | "hide"; secret: string };

function number(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new EditError(`Give the ${what} in seconds.`);
  return value;
}

/** The core's edit function for a hand edit: the same rules as the command line. */
function change(project: Project, body: Edit): Change {
  const clip = "clip" in body ? String(body.clip) : "";
  switch (body.edit) {
    case "trim":
      return trimClip(project, clip, number(body.length, "length"));
    case "move": {
      const lane = body.lane && LANES.includes(body.lane) ? body.lane : undefined;
      return moveClip(project, clip, number(body.start, "start"), lane);
    }
    case "split":
      return splitClip(project, clip, number(body.at, "time"));
    case "remove":
      return removeClip(project, clip);
    case "text":
      return setText(project, clip, String(body.text ?? ""));
    case "caption":
      return addCaption(
        project,
        number(body.start, "start"),
        number(body.length, "length"),
        String(body.text ?? ""),
      );
    case "allow":
      return allowSecret(project, String(body.secret));
    case "hide":
      return hideSecret(project, String(body.secret));
    default:
      throw new EditError("That is not an edit the editor knows.");
  }
}

/** HyperFrames' player and the runtime it loads from beside itself: served here, never fetched. */
const PLAYER = new Set(["hyperframes-player.global.js", "hyperframe.runtime.iife.js"]);
const HYPERFRAMES = path.dirname(fileURLToPath(import.meta.resolve("hyperframes/package.json")));

/** A file the page needs, from its package: a font or the player. */
async function packaged(pathname: string): Promise<{ body: Buffer; type: string } | undefined> {
  const font = pathname.match(/^\/(?:composition\/)?(fonts\/[\w.-]+\.woff2)$/)?.[1];
  const source = font && FONTS[font];
  if (source) {
    return { body: await readFile(fileURLToPath(import.meta.resolve(source))), type: "font/woff2" };
  }
  const script = pathname.match(/^\/player\/([\w.-]+\.js)$/)?.[1];
  if (script && PLAYER.has(script)) {
    return {
      body: await readFile(path.join(HYPERFRAMES, "dist", script)),
      type: "text/javascript",
    };
  }
  return undefined;
}

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Diffreel</title>
<link rel="stylesheet" href="/editor.css">
<script src="/player/hyperframes-player.global.js"></script>
</head>
<body>
<div id="editor"></div>
<script type="module" src="/editor.js"></script>
</body>
</html>
`;

/** A shape the page asked for, or the wide one. */
function shapeFrom(value: unknown): Shape {
  return typeof value === "string" && value in SHAPES ? (value as Shape) : "16:9";
}

async function exists(target: string): Promise<boolean> {
  return stat(target).then(
    () => true,
    () => false,
  );
}

export async function serveEditor(file: string, options: EditorOptions = {}): Promise<Editor> {
  const bundle: Bundle = await bundleEditor();
  const pages = new Set<ServerResponse>();
  let state: State = { changes: [], canRedo: false, secrets: [], unseen: 0 };
  /** The video as it is on disk: what the player's composition is made from. */
  let raw: Project | undefined;
  const exportState = () => ({
    exporting: state.exporting,
    exported: state.exported,
    exportError: state.exportError,
  });

  async function read(): Promise<State> {
    const history = await loadHistory(file);
    const changes = [...history.done].reverse().map(({ note, at }) => ({ note, at }));
    try {
      raw = await loadVideo(file);
      const seen = raw.secrets?.seen ?? [];
      const secrets = secretsIn(raw).map(({ value: _value, count: _count, ...each }) => each);
      return {
        ...exportState(),
        project: hide(raw),
        secrets,
        unseen: secrets.filter((each) => !seen.includes(each.id)).length,
        changes,
        canRedo: history.undone.length > 0,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      return { ...state, ...exportState(), changes, canRedo: false, error: reason };
    }
  }
  state = await read();

  function broadcast() {
    const message = `data: ${JSON.stringify(state)}\n\n`;
    for (const page of pages) page.write(message);
  }

  // Files are replaced whole (written, then renamed), so watch the folder.
  const names = new Set([path.basename(file), path.basename(historyPath(file))]);
  let pending: NodeJS.Timeout | undefined;
  const watcher = watch(path.dirname(file), (_event, name) => {
    if (!name || !names.has(name)) return;
    clearTimeout(pending);
    pending = setTimeout(async () => {
      const next = await read();
      if (JSON.stringify(next) === JSON.stringify(state)) return;
      state = next;
      broadcast();
    }, 40);
  });

  let resolveClosed = () => {};
  const closed = new Promise<void>((resolve) => {
    resolveClosed = resolve;
  });
  let idleTimer: NodeJS.Timeout | undefined;

  function send(response: ServerResponse, body: string, type: string, status = 200) {
    response.writeHead(status, { "content-type": type, "cache-control": "no-store" });
    response.end(body);
  }

  function events(request: IncomingMessage, response: ServerResponse) {
    response.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      connection: "keep-alive",
    });
    response.write(`data: ${JSON.stringify(state)}\n\n`);
    pages.add(response);
    clearTimeout(idleTimer);
    request.on("close", () => {
      pages.delete(response);
      if (pages.size === 0) idleTimer = setTimeout(close, options.idle ?? 3000);
    });
  }

  // One change at a time, so two quick edits never write over each other.
  let queue: Promise<unknown> = Promise.resolve();
  function serial<T>(task: () => Promise<T>): Promise<T> {
    const next = queue.then(task, task);
    queue = next.catch(() => {});
    return next;
  }

  async function body(request: IncomingMessage): Promise<unknown> {
    let text = "";
    for await (const chunk of request) text += chunk;
    return text ? JSON.parse(text) : {};
  }

  /** Changes come only from the editor's own page: never from another site. */
  function trusted(request: IncomingMessage, type = "application/json"): boolean {
    const own = `http://127.0.0.1:${port}`;
    return (
      request.headers.origin === own &&
      request.headers.host === own.slice("http://".length) &&
      (request.headers["content-type"] ?? "").startsWith(type)
    );
  }

  /** A file dropped on the page: kept in a footage folder beside the video, then added. */
  async function receiveFootage(request: IncomingMessage, response: ServerResponse, url: URL) {
    const json = (status: number, value: unknown) =>
      send(response, JSON.stringify(value), "application/json", status);
    if (!trusted(request, "application/octet-stream"))
      return json(403, { error: "Only the editor's own page can change the video." });
    const name = (url.searchParams.get("name") ?? "")
      .split(/[\\/]/)
      .at(-1)
      ?.replace(/[^\w.-]+/g, "-")
      .replace(/^[.-]+/, "");
    if (!name) return json(400, { error: "The file needs a name." });
    const at = url.searchParams.has("at") ? Number(url.searchParams.get("at")) : undefined;
    const folder = path.join(path.dirname(file), "footage");
    await mkdir(folder, { recursive: true });
    let target = path.join(folder, name);
    for (let n = 2; await exists(target); n++) {
      target = path.join(folder, name.replace(/(\.[^.]*)?$/, `-${n}$1`));
    }
    await new Promise<void>((resolve, reject) => {
      const out = createWriteStream(target);
      request.pipe(out);
      out.on("finish", resolve);
      out.on("error", reject);
      request.on("error", reject);
    });
    try {
      const note = await serial(async () => {
        const { duration: length, audio } = await probeFootage(target, name);
        const before = await loadVideo(file);
        const relative = path.relative(path.dirname(file), target);
        const result = addFootage(before, { file: relative, duration: length, audio }, { at });
        await applyChange(file, before, result);
        return result.note;
      });
      json(200, { note });
    } catch (error) {
      await rm(target, { force: true });
      if (error instanceof EditError) return json(400, { error: error.message });
      json(500, { error: error instanceof Error ? error.message : String(error) });
    }
  }

  /** A footage file the composition plays, by its served name, with ranges so it can seek. */
  async function serveFootage(request: IncomingMessage, response: ServerResponse, name: string) {
    const clip = raw?.clips.find((each) => each.footage && footageName(each.footage.file) === name);
    if (!clip?.footage) return send(response, "Not found", "text/plain", 404);
    const source = path.resolve(path.dirname(file), clip.footage.file);
    let size: number;
    try {
      size = (await stat(source)).size;
    } catch {
      return send(response, "Not found", "text/plain", 404);
    }
    const type = /\.(mov)$/i.test(source)
      ? "video/quicktime"
      : /\.webm$/i.test(source)
        ? "video/webm"
        : "video/mp4";
    const range = request.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
    if (!range) {
      response.writeHead(200, {
        "content-type": type,
        "content-length": size,
        "accept-ranges": "bytes",
      });
      return void createReadStream(source).pipe(response);
    }
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      response.writeHead(416, { "content-range": `bytes */${size}` });
      return void response.end();
    }
    response.writeHead(206, {
      "content-type": type,
      "content-length": end - start + 1,
      "content-range": `bytes ${start}-${end}/${size}`,
      "accept-ranges": "bytes",
    });
    createReadStream(source, { start, end }).pipe(response);
  }

  /** Export the video as it is now, as `diffreel export` would, and report as it goes. */
  async function exportNow(shape: Shape): Promise<string> {
    if (state.exporting) throw new EditError("The video is already exporting.");
    const project = await loadVideo(file);
    const held = waiting(project);
    if (held) {
      throw new EditError(
        `Export waits until you've seen what it will hide: ${held}, drawn as dots. It's listed under Secrets.`,
      );
    }
    const out = exportPath(file, shape);
    const shown = path.relative(process.cwd(), out).startsWith("..")
      ? out
      : path.relative(process.cwd(), out);
    state = { ...state, exporting: { percent: 0 }, exported: undefined, exportError: undefined };
    broadcast();
    let last = -1;
    exportVideo(project, out, (percent) => {
      if (Math.floor(percent) === last) return;
      last = Math.floor(percent);
      state = { ...state, exporting: { percent } };
      broadcast();
    }).then(
      () => {
        state = { ...state, exporting: undefined, exported: { path: shown } };
        broadcast();
      },
      (error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error);
        state = { ...state, exporting: undefined, exportError: reason };
        broadcast();
      },
    );
    return `Exporting ${shown}.`;
  }

  async function act(request: IncomingMessage, response: ServerResponse, route: string) {
    const json = (status: number, value: unknown) =>
      send(response, JSON.stringify(value), "application/json", status);
    if (!trusted(request))
      return json(403, { error: "Only the editor's own page can change the video." });
    try {
      const input = (await body(request)) as Edit;
      const note = await serial(async () => {
        if (route === "undo" || route === "redo") return (await step(file, route)).note;
        if (route === "export") return exportNow(shapeFrom((input as { shape?: string }).shape));
        if (route === "seen") {
          await saveVideo(file, markSeen(await loadVideo(file)));
          return "Every secret has been seen.";
        }
        const before = await loadVideo(file);
        const result = change(before, input);
        await applyChange(file, before, result);
        return result.note;
      });
      json(200, { note });
    } catch (error) {
      if (error instanceof EditError) return json(400, { error: error.message });
      if (error instanceof SyntaxError) return json(400, { error: "The edit could not be read." });
      json(500, { error: error instanceof Error ? error.message : String(error) });
    }
  }

  let port = 0;
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const route = url.pathname.match(/^\/api\/(edit|undo|redo|export|seen)$/)?.[1];
    if (request.method === "POST" && route) return void act(request, response, route);
    if (request.method === "POST" && url.pathname === "/api/footage") {
      return void receiveFootage(request, response, url);
    }
    const footage = url.pathname.match(/^\/composition\/(footage\/[\w.-]+)$/)?.[1];
    if (footage) return void serveFootage(request, response, footage);
    if (request.method === "GET" && url.pathname === "/") {
      return send(response, PAGE, "text/html; charset=utf-8");
    }
    if (url.pathname === "/editor.js") return send(response, bundle.js, "text/javascript");
    if (url.pathname === "/editor.css") return send(response, bundle.css, "text/css");
    if (url.pathname === "/api/events") return events(request, response);
    if (url.pathname === "/composition/index.html") {
      // The renderer adds the runtime that times the clips at export; the player needs it here.
      const html = raw
        ? composition(raw, shapeFrom(url.searchParams.get("shape"))).replace(
            "</head>",
            '<script src="/player/hyperframe.runtime.iife.js"></script></head>',
          )
        : "";
      return send(response, html, "text/html; charset=utf-8", html ? 200 : 404);
    }
    packaged(url.pathname).then(
      (found) => {
        if (!found) return send(response, "Not found", "text/plain", 404);
        response.writeHead(200, { "content-type": found.type, "cache-control": "max-age=3600" });
        response.end(found.body);
      },
      () => send(response, "Not found", "text/plain", 404),
    );
  });

  function close() {
    watcher.close();
    clearTimeout(pending);
    for (const page of pages) page.end();
    server.close(() => resolveClosed());
  }

  await new Promise<void>((resolve) => server.listen(options.port ?? 0, "127.0.0.1", resolve));
  port = (server.address() as AddressInfo).port;
  return { address: `http://127.0.0.1:${port}/`, closed, close };
}
