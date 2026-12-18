// End-to-end tests: run the real `diffreel` command against an example
// session in a temporary folder, as an agent would.

import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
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
