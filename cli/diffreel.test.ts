// End-to-end tests: run the real `diffreel` command against an example
// session in a temporary folder, as an agent would.

import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { type TestContext, test } from "node:test";
import { promisify } from "node:util";
import { composition, footageName } from "../app/editor/core/composition.ts";
import { ask, LOG, result, tool } from "../app/editor/core/fixtures.ts";
import type { Project } from "../app/editor/core/types.ts";

const COMMAND = path.join(import.meta.dirname, "diffreel.ts");

/** A working folder with one Claude Code session in it, and a way to run the command there. */
async function workspace(lines: string[] = LOG) {
  const home = await mkdtemp(path.join(os.tmpdir(), "diffreel-home-"));
  const work = await realpath(await mkdtemp(path.join(os.tmpdir(), "diffreel-work-")));
  const sessions = path.join(home, "projects", work.replace(/[^a-zA-Z0-9]/g, "-"));
  await mkdir(sessions, { recursive: true });
  const log = lines.map((line) => line.replace('"cwd":"/p"', `"cwd":${JSON.stringify(work)}`));
  await writeFile(path.join(sessions, "s1.jsonl"), `${log.join("\n")}\n`);

  async function run(...args: string[]) {
    return runWith({}, ...args);
  }
  async function runWith(env: Record<string, string>, ...args: string[]) {
    try {
      const { stdout, stderr } = await promisify(execFile)("node", [COMMAND, ...args], {
        cwd: work,
        env: { ...process.env, CLAUDE_CONFIG_DIR: home, ...env },
      });
      return { code: 0, stdout, stderr };
    } catch (error) {
      const failed = error as { code: number; stdout: string; stderr: string };
      return { code: failed.code, stdout: failed.stdout, stderr: failed.stderr };
    }
  }
  return { work, run, runWith };
}

test("diffreel makes a video file named for Diffreel", async () => {
  const { work, run } = await workspace();
  const made = await run("new", "s1", "--name", "Login fix");
  assert.equal(made.code, 0, made.stderr);
  assert.match(made.stdout, /^Made videos\/login-fix\.diffreel\.json from \d+ moments\./);

  const file = JSON.parse(
    await readFile(path.join(work, "videos", "login-fix.diffreel.json"), "utf8"),
  );
  assert.equal(file.format, "diffreel/1");
  assert.equal(file.name, "Login fix");

  const shown = await run("show", "login-fix");
  assert.equal(shown.code, 0, shown.stderr);
  assert.match(shown.stdout, /^"Login fix" · 0:19\.5 · 1920×1080 · 8 clips/);
});

test("diffreel help names the command", async () => {
  const { run } = await workspace();
  const help = await run("help");
  assert.match(help.stdout, /^diffreel: make and edit videos of coding sessions/);
});

test("an edit prints what changed, and a bad one says why and fails", async () => {
  const { run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  const removed = await run("remove", "login-fix", "c2");
  assert.equal(removed.code, 0, removed.stderr);
  assert.match(removed.stdout, /^Removed c2 \(Edited login\.ts\); the video is now 0:14\.5 long\./);

  const missing = await run("remove", "login-fix", "c99");
  assert.equal(missing.code, 1);
  assert.match(missing.stderr, /There is no clip "c99"/);
});

/** A 3-second video: an ask, then a code change, under one caption. */
async function shortVideo(work: string) {
  const project: Project = {
    format: "diffreel/1",
    name: "Smoke",
    size: { width: 1920, height: 1080 },
    fps: 30,
    sessions: [{ id: "s1", path: "s1.jsonl" }],
    moments: {
      m1: { id: "m1", session: "s1", at: "", kind: "ask", title: "Fix the login bug" },
      m2: { id: "m2", session: "s1", at: "", kind: "edit", title: "Edited login.ts" },
    },
    clips: [
      { id: "c1", lane: "chat", start: 0, length: 1.5, moment: "m1" },
      { id: "c2", lane: "code", start: 1.5, length: 1.5, moment: "m2" },
      { id: "c3", lane: "captions", start: 0, length: 3, text: "Fix the login bug" },
    ],
  };
  await mkdir(path.join(work, "videos"), { recursive: true });
  await writeFile(path.join(work, "videos", "smoke.diffreel.json"), JSON.stringify(project));
}

test("export says what to install when ffmpeg or Chrome is missing", async () => {
  const { work, runWith } = await workspace();
  await shortVideo(work);
  const noFfmpeg = await runWith({ HYPERFRAMES_FFMPEG_PATH: "/nowhere/ffmpeg" }, "export", "smoke");
  assert.equal(noFfmpeg.code, 1);
  assert.match(noFfmpeg.stderr, /^Export needs ffmpeg to make the MP4\. Install it/);
  assert.doesNotMatch(noFfmpeg.stderr, /\n {4}at /, "no stack trace");

  const noChrome = await runWith(
    { HYPERFRAMES_BROWSER_PATH: "/nowhere/chrome" },
    "export",
    "smoke",
  );
  assert.equal(noChrome.code, 1);
  assert.match(
    noChrome.stderr,
    /^Export needs Chrome to draw the frames\. Run npx hyperframes browser ensure/,
  );
});

/** A frame of the MP4 at `at` seconds, as 96×54 grey pixels. */
async function frameAt(file: string, at: number): Promise<Buffer> {
  const { stdout } = await promisify(execFile)(
    "ffmpeg",
    ["-v", "error", "-ss", String(at), "-i", file, "-frames:v", "1"].concat([
      "-vf",
      "scale=96:54,format=gray",
      "-f",
      "rawvideo",
      "-",
    ]),
    { encoding: "buffer" },
  );
  return stdout;
}

/** The MP4's video stream and its length in seconds. */
async function probe(file: string) {
  const { stdout } = await promisify(execFile)("ffprobe", [
    ...["-v", "error", "-select_streams", "v:0", "-of", "json"],
    ...["-show_entries", "stream=codec_name,width,height,r_frame_rate:format=duration"],
    file,
  ]);
  const { streams, format } = JSON.parse(stdout);
  return { stream: streams[0], seconds: Number(format.duration) };
}

test("export renders the video to an MP4 beside it, with the end card unless turned off", async () => {
  const { work, run } = await workspace();
  await shortVideo(work);
  const file = path.join(work, "videos", "smoke.mp4");

  const exported = await run("export", "smoke");
  assert.equal(exported.code, 0, exported.stderr);
  assert.equal(
    exported.stdout,
    "Exported videos/smoke.mp4 (0:03.0 and the 2-second end card, 1920×1080, 30 fps).\n",
  );
  assert.match(exported.stderr, /Exporting… 50%/);
  const withCard = await probe(file);
  assert.deepEqual(withCard.stream, {
    codec_name: "h264",
    width: 1920,
    height: 1080,
    r_frame_rate: "30/1",
  });
  assert.equal(withCard.seconds, 5);

  const ask = await frameAt(file, 0.75);
  const edit = await frameAt(file, 2.25);
  assert.ok(new Set(ask).size > 2, "the frame has something drawn on it");
  assert.notDeepEqual(ask, edit, "the code change replaces the ask at 1.5 s");

  const plain = await run("export", "smoke", "--no-end-card");
  assert.equal(plain.code, 0, plain.stderr);
  assert.equal(plain.stdout, "Exported videos/smoke.mp4 (0:03.0, 1920×1080, 30 fps).\n");
  assert.equal((await probe(file)).seconds, 3);
  const saved = JSON.parse(
    await readFile(path.join(work, "videos", "smoke.diffreel.json"), "utf8"),
  );
  assert.equal(saved.endCard, false, "the video file remembers it");
  assert.equal((await run("export", "smoke")).code, 0);
  assert.equal((await probe(file)).seconds, 3, "and the next export keeps it off");
});

test("new shows code from commits, and says which scenes have none", async () => {
  const lines = [
    ask("fix the login check with sed"),
    tool("toolu_dddd0001", "Bash", { command: "sed -i '' s/user/user.active/ app/login.ts" }),
    result("toolu_dddd0001", ""),
    tool("toolu_dddd0002", "Bash", { command: `git commit -am "Check the user is active"` }),
    result("toolu_dddd0002", "[main 1a2b3c] Check the user is active"),
    ask("rename the helper"),
    tool("toolu_dddd0003", "Bash", { command: "sed -i '' s/start/begin/ app/login.ts" }),
    result("toolu_dddd0003", ""),
    tool("toolu_dddd0004", "Bash", { command: "npm test" }),
    result("toolu_dddd0004", "12 passed"),
  ];
  const { work, run } = await workspace(lines);
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
      cwd: work,
    });
  git("init", "-q");
  await mkdir(path.join(work, "app"));
  await writeFile(path.join(work, "app/login.ts"), "if (user) start(user);\n");
  git("add", "-A");
  git("commit", "-q", "-m", "Start");
  await writeFile(path.join(work, "app/login.ts"), "if (user.active) start(user);\n");
  git("commit", "-q", "-am", "Check the user is active");

  const made = await run("new", "s1", "--name", "Login");
  assert.equal(made.code, 0, made.stderr);
  assert.match(
    made.stdout,
    /^1 scene shows no code: its changes went through shell commands and were never committed\.$/m,
  );
  const shown = await run("show", "login");
  assert.match(shown.stdout, /code +c\d+ +Changed login\.ts from the commit/);
  assert.match(shown.stdout, /terminal +c\d+ +Committed: Check the user is active/);
});

test("every edit can be undone and redone, from a history beside the video", async () => {
  const { work, run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  const length = async () =>
    (await run("show", "login-fix")).stdout.match(/· (\d:\d\d\.\d) ·/)?.[1];
  assert.equal(await length(), "0:19.5");

  assert.equal((await run("remove", "login-fix", "c2")).code, 0);
  assert.equal((await run("trim", "login-fix", "c1", "4")).code, 0);
  assert.equal((await run("text", "login-fix", "c1", "The ask")).code, 0);

  const history = JSON.parse(
    await readFile(path.join(work, "videos", ".login-fix.history.json"), "utf8"),
  );
  assert.deepEqual(
    history.done.map((step: { note: string }) => step.note),
    [
      "Removed c2 (Edited login.ts); the video is now 0:14.5 long.",
      "c1 now lasts 4 s; the video is 0:15.5 long.",
      'c1 now reads "The ask".',
    ],
  );

  const first = await run("undo", "login-fix");
  assert.equal(first.stdout, 'Undid: c1 now reads "The ask". The video is 0:15.5 long.\n');
  const second = await run("undo", "login-fix");
  assert.equal(second.stdout, "Undid: c1 now lasts 4 s. The video is 0:14.5 long.\n");
  assert.equal(await length(), "0:14.5");

  const again = await run("redo", "login-fix");
  assert.equal(again.stdout, "Redid: c1 now lasts 4 s. The video is 0:15.5 long.\n");
  assert.equal(await length(), "0:15.5");

  await run("undo", "login-fix");
  await run("undo", "login-fix");
  const none = await run("undo", "login-fix");
  assert.equal(none.code, 1);
  assert.match(none.stderr, /^There is nothing to undo\./);
  assert.equal(await length(), "0:19.5", "undo with nothing to undo changes nothing");
});

test("export waits until the secrets have been seen, and one can be let through", async () => {
  const key = "sk-ant-api03-AbCdEf0123456789XyZaBcD";
  const { work, run, runWith } = await workspace([
    ask(`deploy with the key ${key}`),
    tool("toolu_eeee0001", "Bash", { command: "npm test" }),
    result("toolu_eeee0001", "12 passed"),
  ]);
  await run("new", "s1", "--name", "Deploy");
  const noFfmpeg = { HYPERFRAMES_FFMPEG_PATH: "/nowhere/ffmpeg" };

  const held = await runWith(noFfmpeg, "export", "deploy");
  assert.equal(held.code, 1);
  assert.equal(
    held.stderr,
    "Export waits until you've seen what it will hide: 1 secret, drawn as dots. See it with: diffreel secrets deploy\n",
  );

  const listed = await run("secrets", "deploy");
  assert.equal(listed.code, 0, listed.stderr);
  const id = listed.stdout.match(/^([0-9a-f]{4}) +key +sk-a…cD +2 places: c1, c\d+$/m)?.[1];
  assert.ok(id, listed.stdout);
  assert.match(listed.stdout, /^1 secret, drawn as dots in the video:$/m);
  assert.match(
    listed.stdout,
    /Let one through on purpose with: diffreel secrets deploy --allow <id>/,
  );

  const past = await runWith(noFfmpeg, "export", "deploy");
  assert.match(past.stderr, /^Export needs ffmpeg/, "seen, so export goes on to render");

  const allowed = await run("secrets", "deploy", "--allow", id);
  assert.equal(allowed.stdout, "Let sk-a…cD (key) through; it shows in 2 places.\n");
  const saved = JSON.parse(
    await readFile(path.join(work, "videos", "deploy.diffreel.json"), "utf8"),
  );
  assert.deepEqual(saved.secrets.allowed, [id]);
  assert.match(
    (await run("secrets", "deploy")).stdout,
    /key +sk-a…cD +2 places: c1, c\d+ +let through$/m,
  );
  assert.match((await run("undo", "deploy")).stdout, /^Undid: Let sk-a…cD \(key\) through/);

  await run("text", "deploy", "c1", "Mail ada.lovelace@fastmail.com");
  const again = await runWith(noFfmpeg, "export", "deploy");
  assert.match(again.stderr, /^Export waits until you've seen what it will hide: 1 new secret/);
});

/** A 2-second video with a tone, made with ffmpeg, as a screen recording stands in. */
async function recording(file: string) {
  await promisify(execFile)("ffmpeg", [
    ...["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=size=640x360:rate=30:duration=2"],
    ...["-f", "lavfi", "-i", "sine=frequency=440:duration=2", "-shortest"],
    ...["-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", file],
  ]);
}

test("footage add puts a recording on the footage lane, and export plays it with its sound", async () => {
  const { work, run } = await workspace();
  await shortVideo(work);
  await recording(path.join(work, "demo.mp4"));

  const missing = await run("footage", "add", "smoke", "nowhere.mov");
  assert.equal(missing.code, 1);
  assert.equal(missing.stderr, 'There is no file at "nowhere.mov".\n');
  await writeFile(path.join(work, "notes.mp4"), "not a video");
  const unreadable = await run("footage", "add", "smoke", "notes.mp4");
  assert.equal(unreadable.code, 1);
  assert.equal(unreadable.stderr, '"notes.mp4" could not be read as a video.\n');

  const added = await run("footage", "add", "smoke", "demo.mp4");
  assert.equal(added.code, 0, added.stderr);
  assert.equal(
    added.stdout,
    "Added c4 (demo.mp4) at 0:03.0 on the footage lane; the video is now 0:05.0 long.\n",
  );
  const saved = JSON.parse(
    await readFile(path.join(work, "videos", "smoke.diffreel.json"), "utf8"),
  );
  assert.deepEqual(saved.clips.at(-1).footage, {
    file: "../demo.mp4",
    from: 0,
    duration: 2,
    audio: true,
  });

  const exported = await run("export", "smoke", "--no-end-card");
  assert.equal(exported.code, 0, exported.stderr);
  const file = path.join(work, "videos", "smoke.mp4");
  assert.equal((await probe(file)).seconds, 5);
  const { stdout } = await promisify(execFile)("ffprobe", [
    ...["-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_name"],
    ...["-of", "csv=p=0", file],
  ]);
  assert.equal(stdout.trim(), "aac", "the recording's sound is in the MP4");
  const footage = await frameAt(file, 4);
  assert.notDeepEqual(footage, await frameAt(file, 2.25), "the recording replaces the code change");
});

test("export --size makes a square or tall MP4 beside the wide one, from the same timeline", async () => {
  const { work, run } = await workspace();
  await shortVideo(work);
  const wrong = await run("export", "smoke", "--size", "4:3");
  assert.equal(wrong.code, 1);
  assert.equal(wrong.stderr, '"4:3" is not a size. Sizes: 16:9, 1:1, 9:16.\n');

  const tall = await run("export", "smoke", "--size", "9:16", "--no-end-card");
  assert.equal(tall.code, 0, tall.stderr);
  assert.equal(tall.stdout, "Exported videos/smoke-9x16.mp4 (0:03.0, 1080×1920, 30 fps).\n");
  const { stream } = await probe(path.join(work, "videos", "smoke-9x16.mp4"));
  assert.deepEqual([stream.width, stream.height], [1080, 1920]);
  const saved = JSON.parse(
    await readFile(path.join(work, "videos", "smoke.diffreel.json"), "utf8"),
  );
  assert.deepEqual(saved.size, { width: 1920, height: 1080 }, "the video file keeps its own size");
});

// --- The editor ------------------------------------------------------------

/** Run `diffreel open` in the background; resolves with its address once it is listening. */
async function openEditor(
  t: TestContext,
  work: string,
  video: string,
  env: Record<string, string> = {},
) {
  const { spawn } = await import("node:child_process");
  const child = spawn("node", [COMMAND, "open", video, "--no-browser"], {
    cwd: work,
    env: { ...process.env, DIFFREEL_IDLE: "1", ...env },
  });
  t.after(() => child.kill());
  let out = "";
  const exited = new Promise<number | null>((resolve) => child.on("exit", resolve));
  const address = await new Promise<string>((resolve, reject) => {
    child.stdout.on("data", (chunk: Buffer) => {
      out += chunk;
      const found = out.match(/http:\/\/127\.0\.0\.1:\d+\//);
      if (found) resolve(found[0]);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      out += chunk;
    });
    exited.then(() => reject(new Error(`open exited: ${out}`)));
  });
  return { address, exited, child, output: () => out };
}

/** Read server-sent events until one matches. */
async function nextEvent(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  wanted: (data: {
    project?: Project;
    error?: string;
    exportError?: string;
    unseen?: number;
    secrets?: { id: string; allowed: boolean }[];
  }) => boolean,
) {
  const decoder = new TextDecoder();
  let buffer = "";
  const limit = Date.now() + 5000;
  for (;;) {
    const left = limit - Date.now();
    const { value, done } = await Promise.race([
      reader.read(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("No such event within 5 seconds")), Math.max(left, 0)),
      ),
    ]);
    if (done) throw new Error("The event stream ended");
    buffer += decoder.decode(value, { stream: true });
    for (let end = buffer.indexOf("\n\n"); end >= 0; end = buffer.indexOf("\n\n")) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const line = block.split("\n").find((each) => each.startsWith("data: "));
      if (!line) continue;
      const data = JSON.parse(line.slice(6));
      if (wanted(data)) return data;
    }
  }
}

test("open serves the video to the editor, and stops when the page closes", async (t) => {
  const { work, run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  const editor = await openEditor(t, work, "login-fix");
  assert.match(
    editor.output(),
    /^Editor open at http:\/\/127\.0\.0\.1:\d+\/ for videos\/login-fix\.diffreel\.json/m,
  );

  const page = await fetch(editor.address);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<div id="editor">/);

  const events = await fetch(new URL("api/events", editor.address));
  const reader = events.body?.getReader();
  assert.ok(reader);
  const first = await nextEvent(reader, (data) => Boolean(data.project));
  assert.equal(first.project?.name, "Login fix");

  await reader.cancel();
  assert.equal(await editor.exited, 0, "the server stops once no page is open");
});

test("the editor follows the agent's changes, and keeps the last good video when the file breaks", async (t) => {
  const { work, run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  const editor = await openEditor(t, work, "login-fix");
  const reader = (await fetch(new URL("api/events", editor.address))).body?.getReader();
  assert.ok(reader);
  await nextEvent(reader, (data) => Boolean(data.project));

  const started = Date.now();
  await run("remove", "login-fix", "c2");
  const changed = (await nextEvent(reader, (data) => data.project?.clips.length === 7)) as {
    changes: { note: string }[];
  };
  assert.ok(Date.now() - started < 3000, "the page hears of a change within a second of it");
  assert.equal(
    changed.changes[0]?.note,
    "Removed c2 (Edited login.ts); the video is now 0:14.5 long.",
  );

  await writeFile(path.join(work, "videos", "login-fix.diffreel.json"), '{"format": "diffr');
  const broken = await nextEvent(reader, (data) => Boolean(data.error));
  assert.equal(broken.error, "It could not be read as JSON.");
  assert.equal(broken.project?.clips.length, 7, "the last good video stays");

  await reader.cancel();
  await editor.exited;
});

test("hand edits use the same rules and history as the command, and only the editor may send them", async (t) => {
  const { work, run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  const editor = await openEditor(t, work, "login-fix");
  const post = (route: string, body: unknown, origin = editor.address.slice(0, -1)) =>
    fetch(new URL(route, editor.address), {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify(body),
    });

  const trimmed = await post("api/edit", { edit: "trim", clip: "c1", length: 4 });
  assert.equal(trimmed.status, 200);
  assert.deepEqual(await trimmed.json(), { note: "c1 now lasts 4 s; the video is 0:20.5 long." });

  const refused = await post("api/edit", { edit: "remove", clip: "c99" });
  assert.equal(refused.status, 400);
  assert.match((await refused.json()).error, /There is no clip "c99"/);

  const moved = await post("api/edit", { edit: "move", clip: "c1", start: 30 });
  assert.equal(moved.status, 200);
  const undone = await post("api/undo", {});
  assert.deepEqual(await undone.json(), {
    note: "Undid: Moved c1 to 0:30.0 on the chat lane. The video is 0:20.5 long.",
  });
  const fromCommand = await run("undo", "login-fix");
  assert.equal(fromCommand.stdout, "Undid: c1 now lasts 4 s. The video is 0:19.5 long.\n");

  const elsewhere = await post("api/edit", { edit: "remove", clip: "c1" }, "https://example.com");
  assert.equal(elsewhere.status, 403);
  assert.match((await run("show", "login-fix")).stdout, /· 0:19\.5 ·/, "nothing changed");
});

test("the editor's player plays the export's own composition, from this machine", async (t) => {
  const { work, run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  const editor = await openEditor(t, work, "login-fix");
  const project = JSON.parse(
    await readFile(path.join(work, "videos", "login-fix.diffreel.json"), "utf8"),
  ) as Project;

  const shown = await (await fetch(new URL("composition/index.html", editor.address))).text();
  // The runtime times the clips, as the renderer's own does at export.
  const runtime = '<script src="/player/hyperframe.runtime.iife.js"></script>';
  assert.ok(shown.includes(runtime), "the composition loads the HyperFrames runtime");
  assert.equal(shown.replace(runtime, ""), composition(project));
  const font = await fetch(new URL("composition/fonts/geist-mono-400.woff2", editor.address));
  assert.equal(font.status, 200);
  for (const script of ["hyperframes-player.global.js", "hyperframe.runtime.iife.js"]) {
    const served = await fetch(new URL(`player/${script}`, editor.address));
    assert.equal(served.status, 200, script);
    assert.match(served.headers.get("content-type") ?? "", /javascript/);
  }
});

test("the editor lists the secrets without their values, holds export until they are seen, and lets one through", async (t) => {
  const key = "sk-ant-api03-AbCdEf0123456789XyZaBcD";
  const { work, run } = await workspace([
    ask(`deploy with the key ${key}`),
    tool("toolu_eeee0001", "Bash", { command: "npm test" }),
    result("toolu_eeee0001", "12 passed"),
  ]);
  await run("new", "s1", "--name", "Deploy");
  const editor = await openEditor(t, work, "deploy", {
    HYPERFRAMES_FFMPEG_PATH: "/nowhere/ffmpeg",
  });
  const post = (route: string, body: unknown) =>
    fetch(new URL(route, editor.address), {
      method: "POST",
      headers: { "content-type": "application/json", origin: editor.address.slice(0, -1) },
      body: JSON.stringify(body),
    });
  const reader = (await fetch(new URL("api/events", editor.address))).body?.getReader();
  assert.ok(reader);

  const first = await nextEvent(reader, (data) => Boolean(data.project));
  assert.equal(first.unseen, 1);
  assert.deepEqual(
    first.secrets.map(({ kind, preview, clips, allowed }: Record<string, unknown>) => ({
      kind,
      preview,
      clips,
      allowed,
    })),
    [{ kind: "key", preview: "sk-a…cD", clips: ["c1", "c3"], allowed: false }],
  );
  assert.ok(!JSON.stringify(first).includes(key), "the page is never sent the secret itself");

  const held = await post("api/export", {});
  assert.equal(held.status, 400);
  assert.deepEqual(await held.json(), {
    error:
      "Export waits until you've seen what it will hide: 1 secret, drawn as dots. It's listed under Secrets.",
  });

  assert.equal((await post("api/seen", {})).status, 200);
  await nextEvent(reader, (data) => data.unseen === 0);

  const allowed = await post("api/edit", { edit: "allow", secret: first.secrets[0].id });
  assert.deepEqual(await allowed.json(), {
    note: "Let sk-a…cD (key) through; it shows in 2 places.",
  });
  await nextEvent(reader, (data) => data.secrets?.[0]?.allowed === true);
  const shown = await (await fetch(new URL("composition/index.html", editor.address))).text();
  assert.ok(shown.includes(key), "the player shows it as it is once let through");

  assert.equal((await post("api/export", {})).status, 200);
  const stopped = await nextEvent(reader, (data) => Boolean(data.exportError));
  assert.match(stopped.exportError ?? "", /^Export needs ffmpeg/, "export went on to render");
  await reader.cancel();
});

test("a file dropped in the editor is saved beside the video, added at the playhead, and played from there", async (t) => {
  const { work, run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  await recording(path.join(work, "demo.mp4"));
  const editor = await openEditor(t, work, "login-fix");
  const upload = (name: string, body: Uint8Array, origin = editor.address.slice(0, -1)) =>
    fetch(new URL(`api/footage?name=${encodeURIComponent(name)}&at=3`, editor.address), {
      method: "POST",
      headers: { "content-type": "application/octet-stream", origin },
      body: new Blob([new Uint8Array(body)]),
    });
  const bytes = await readFile(path.join(work, "demo.mp4"));

  const foreign = await upload("demo.mp4", bytes, "https://example.com");
  assert.equal(foreign.status, 403);

  const notVideo = await upload("notes.mp4", Buffer.from("not a video"));
  assert.equal(notVideo.status, 400);
  assert.deepEqual(await notVideo.json(), { error: '"notes.mp4" could not be read as a video.' });

  const added = await upload("My demo.mp4", bytes);
  assert.equal(added.status, 200);
  assert.deepEqual(await added.json(), {
    note: "Added c9 (My-demo.mp4) at 0:03.0 on the footage lane; the video is now 0:21.5 long.",
  });
  const saved = await readFile(path.join(work, "videos", "footage", "My-demo.mp4"));
  assert.ok(saved.equals(bytes), "the file is kept beside the video");
  const { stdout } = await run("show", "login-fix", "--json");
  const clip = (JSON.parse(stdout) as Project).clips.find((each) => each.id === "c9");
  assert.equal(clip?.footage?.file, "footage/My-demo.mp4");

  const served = await fetch(
    new URL(`composition/${footageName("footage/My-demo.mp4")}`, editor.address),
    { headers: { range: "bytes=0-99" } },
  );
  assert.equal(served.status, 206, "the player can seek in it");
  assert.equal((await served.arrayBuffer()).byteLength, 100);
  assert.match((await run("undo", "login-fix")).stdout, /^Undid: Added c9 \(My-demo\.mp4\)/);
});

test("the editor previews and exports the shape chosen in it", async (t) => {
  const { work, run } = await workspace();
  await run("new", "s1", "--name", "Login fix");
  const editor = await openEditor(t, work, "login-fix", {
    HYPERFRAMES_FFMPEG_PATH: "/nowhere/ffmpeg",
  });
  const tall = await (
    await fetch(new URL("composition/index.html?shape=9:16", editor.address))
  ).text();
  assert.match(tall, /data-width="1080" data-height="1920"/);
  const wide = await (await fetch(new URL("composition/index.html", editor.address))).text();
  assert.match(wide, /data-width="1920" data-height="1080"/);

  const exported = await fetch(new URL("api/export", editor.address), {
    method: "POST",
    headers: { "content-type": "application/json", origin: editor.address.slice(0, -1) },
    body: JSON.stringify({ shape: "1:1" }),
  });
  assert.deepEqual(await exported.json(), { note: "Exporting videos/login-fix-1x1.mp4." });
});
