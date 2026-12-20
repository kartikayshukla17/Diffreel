import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { composition, footageName, type Shape } from "./composition.ts";
import { draft } from "./draft.ts";
import {
  addCaption,
  addFootage,
  addMoment,
  duration,
  EditError,
  label,
  moveClip,
  removeClip,
  setText,
  splitClip,
  time,
  trimClip,
  validate,
} from "./edit.ts";
import { ask, fixture, LOG, tool, writeLog } from "./fixtures.ts";
import { emptyHistory, record, redo, undo } from "./history.ts";
import { allowSecret, findSecrets, hideSecret, secretsIn } from "./secrets.ts";
import { listSessions, promptText, readMoments } from "./sessions.server.ts";
import type { Clip, LaneId, Moment, Project } from "./types.ts";

// --- Reading ---------------------------------------------------------------

test("a prompt keeps only what the person typed", () => {
  assert.equal(
    promptText([
      { type: "text", text: "<system-reminder>x</system-reminder>" },
      { type: "text", text: "push to github <ide_selection>code</ide_selection>" },
    ]),
    "push to github",
  );
  assert.equal(promptText([{ type: "tool_result", content: "x" }]), "");
  assert.equal(promptText("  hello "), "hello");
});

test("a session log becomes moments, across a compaction", async () => {
  const moments = await readMoments(await fixture());
  const kinds = moments.map((moment) => moment.kind);
  assert.deepEqual(kinds, ["ask", "edit", "test", "test", "compact", "ask", "commit", "reply"]);

  const [first, edit, failed, passed] = moments;
  assert.equal(first?.title, "fix the login bug");
  assert.equal(edit?.title, "Edited login.ts");
  assert.deepEqual(edit?.code?.added, ["if (user && user.active) {", "  start(user);"]);
  assert.equal(failed?.ok, false);
  assert.equal(passed?.ok, true);
  assert.equal(moments[6]?.title, "Committed: Fix login for inactive users");
  assert.ok(
    !moments.some((moment) => moment.title.includes("subagent")),
    "subagent lines are skipped",
  );
  assert.ok(!moments.some((moment) => moment.title.includes("continued")), "summaries are skipped");
});

test("moment ids stay the same between reads", async () => {
  const file = await fixture();
  const a = (await readMoments(file)).map((moment) => moment.id);
  const b = (await readMoments(file)).map((moment) => moment.id);
  assert.deepEqual(a, b);
});

// --- Drafting --------------------------------------------------------------

async function draftProject(length = 60): Promise<Project> {
  const moments = await readMoments(await fixture());
  return draft(moments, { name: "Login fix", sessions: [{ id: "s1", path: "s1.jsonl" }], length });
}

test("a draft tells each turn's story in order, with captions", async () => {
  const project = await draftProject();
  const shown = project.clips
    .filter((clip) => clip.lane !== "captions")
    .map((clip) => project.moments[clip.moment ?? ""]?.kind);
  assert.deepEqual(shown, ["ask", "edit", "test", "test", "ask", "commit"]);
  const captions = project.clips.filter((clip) => clip.lane === "captions");
  assert.deepEqual(
    captions.map((clip) => [clip.text, clip.start, clip.length]),
    [
      ["Fix the login bug", 0, 14],
      ["Commit it", 14, 5.5],
    ],
  );
  assert.equal(duration(project), 19.5);
  validate(project);
});

test("a draft keeps the best turns that fit the length", async () => {
  const project = await draftProject(15);
  assert.ok(duration(project) <= 15);
  assert.equal(project.clips.find((clip) => clip.lane === "captions")?.text, "Fix the login bug");
  assert.ok(!Object.values(project.moments).some((moment) => moment.kind === "commit"));
});

// --- Editing ---------------------------------------------------------------

test("removing a clip closes the gap and shortens its caption", async () => {
  const project = await draftProject();
  const edit = project.clips.find((clip) => clip.lane === "code");
  assert.ok(edit);
  const { project: next, note } = removeClip(project, edit.id);
  assert.equal(duration(next), 14.5);
  assert.equal(next.clips.find((clip) => clip.text === "Fix the login bug")?.length, 9);
  assert.equal(next.clips.find((clip) => clip.text === "Commit it")?.start, 9);
  assert.ok(!(edit.moment && next.moments[edit.moment]), "its moment leaves the file");
  assert.match(note, /Removed c\d+ \(Edited login\.ts\); the video is now 0:14\.5 long\./);
  assert.equal(duration(project), 19.5, "the original is untouched");
});

test("trimming moves later clips and stretches the caption", async () => {
  const project = await draftProject();
  const edit = project.clips.find((clip) => clip.lane === "code");
  assert.ok(edit);
  const longer = trimClip(project, edit.id, 8).project;
  assert.equal(duration(longer), 22.5);
  assert.equal(longer.clips.find((clip) => clip.text === "Fix the login bug")?.length, 17);
  const shorter = trimClip(project, edit.id, 2).project;
  assert.equal(duration(shorter), 16.5);
  assert.throws(() => trimClip(project, edit.id, 0.1), EditError);
});

test("move, split, caption, text and add follow the rules", async () => {
  const project = await draftProject();
  const [first] = project.clips;
  assert.ok(first);
  assert.throws(() => moveClip(project, first.id, 0, "captions"), /overlap/);
  assert.equal(moveClip(project, first.id, 30).project.clips.at(-1)?.start, 30);

  const split = splitClip(project, first.id, 1.5);
  assert.equal(split.project.clips.filter((clip) => clip.moment === first.moment).length, 2);
  assert.throws(() => splitClip(project, first.id, 0.2), EditError);

  assert.throws(() => addCaption(project, 1, 2, "Clash"), /already there/);
  const captioned = addCaption(project, 20, 2, "Shipped");
  assert.equal(duration(captioned.project), 22);

  assert.equal(setText(project, first.id, "Fix login").project.clips[0]?.text, "Fix login");

  const extra: Moment = { id: "x1", session: "s1", at: "", kind: "web", title: "Looked up docs" };
  const added = addMoment(project, extra, 0).project;
  assert.equal(added.clips.find((clip) => clip.moment === "x1")?.lane, "browser");
  assert.equal(duration(added), 22.5);
  assert.throws(() => removeClip(project, "c999"), /no clip "c999"/);
});

test("a broken file is refused with a reason", () => {
  assert.throws(() => validate({}), /not a Diffreel video/);
  assert.throws(
    () =>
      validate({
        format: "diffreel/1",
        moments: {},
        clips: [{ id: "c1", lane: "nope", start: 0, length: 1 }],
      }),
    /unknown lane/,
  );
});

test("commits are read the way they were really written", async () => {
  const lines = [
    tool("toolu_bbbb0001", "Bash", {
      command: `git add -A && git -c user.name="k" -c user.email="$E" commit -q -F - <<'E'\nNew share image\n\nBody.\nE`,
    }),
    tool("toolu_bbbb0002", "Bash", {
      command: `cat > fix.py <<'EOF'\nprint("then git commit it")\nEOF\npython3 fix.py`,
    }),
    tool("toolu_bbbb0003", "Bash", { command: `git commit -m "Short message"` }),
    tool("toolu_bbbb0004", "Bash", {
      command: `cat >> notes.ts <<'EOF'\nrun("git add -A && git commit -m x")\nEOF\nnpm test`,
    }),
    tool("toolu_bbbb0005", "Bash", { command: `git commit -am 'All at once'` }),
  ];
  const file = await writeLog(lines, "s2");
  const moments = await readMoments(file);
  assert.deepEqual(
    moments.map((moment) => [moment.kind, moment.title]),
    [
      ["commit", "Committed: New share image"],
      ["command", "cat > fix.py <<'EOF'"],
      ["commit", "Committed: Short message"],
      ["test", "cat >> notes.ts <<'EOF'"],
      ["commit", "Committed: All at once"],
    ],
  );
  assert.match(moments[0]?.command ?? "", /^git add -A/);
});

// --- Undo and redo ---------------------------------------------------------

test("undo puts back the video from before the last edit, and says what it undid", async () => {
  const start = await draftProject();
  const removed = removeClip(start, "c2");
  const history = record(emptyHistory(), start, removed);

  const undone = undo(history);
  assert.deepEqual(undone.project, start);
  assert.equal(undone.note, "Undid: Removed c2 (Edited login.ts). The video is 0:19.5 long.");
  assert.equal(history.done.length, 1, "the history it was given is not changed");
});

test("redo puts an undone edit back, until a new edit drops what was undone", async () => {
  const start = await draftProject();
  const removed = removeClip(start, "c2");
  const trimmed = trimClip(removed.project, "c1", 4);
  let history = record(record(emptyHistory(), start, removed), removed.project, trimmed);

  history = undo(undo(history).history).history;
  const redone = redo(history);
  assert.deepEqual(redone.project, removed.project);
  assert.equal(redone.note, "Redid: Removed c2 (Edited login.ts). The video is 0:14.5 long.");

  const retitled = setText(redone.project, "c1", "Hello");
  history = record(redone.history, redone.project, retitled);
  assert.throws(() => redo(history), /There is nothing to redo\./);
  assert.deepEqual(undo(history).project, removed.project);
});

test("undo with nothing to undo says so", () => {
  assert.throws(() => undo(emptyHistory()), /There is nothing to undo\./);
});

// --- Code from git ---------------------------------------------------------

/** A git repository in a temporary folder, and a way to commit files to it. */
async function repository() {
  const folder = await realpath(await mkdtemp(path.join(os.tmpdir(), "diffreel-git-")));
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
      cwd: folder,
      encoding: "utf8",
    });
  git("init", "-q");
  async function commit(message: string, files: Record<string, string>) {
    for (const [name, text] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(folder, name)), { recursive: true });
      await writeFile(path.join(folder, name), text);
    }
    git("add", "-A");
    git("commit", "-q", "-m", message);
  }
  return { folder, commit };
}

/** A session that commits once, worked in the given folder. */
async function committingSession(folder: string, message: string) {
  const lines = [
    ask("commit the login fix"),
    tool("toolu_cccc0001", "Bash", { command: `git add -A && git commit -m "${message}"` }),
  ].map((line) => line.replace('"cwd":"/p"', `"cwd":${JSON.stringify(folder)}`));
  return readMoments(await writeLog(lines, "s3"));
}

test("a commit carries its real diff from git, found by its message", async () => {
  const repo = await repository();
  await repo.commit("Start", { "app/login.ts": "if (user) {\n  start(user);\n}\n" });
  await repo.commit("Fix login for inactive users", {
    "app/login.ts": "if (user && user.active) {\n  start(user);\n  log(user);\n}\n",
    "package-lock.json": `${"{}\n".repeat(40)}`,
  });

  const commit = (await committingSession(repo.folder, "Fix login for inactive users")).find(
    (moment) => moment.kind === "commit",
  );
  assert.deepEqual(commit?.code, {
    file: path.join(repo.folder, "app/login.ts"),
    removed: ["if (user) {"],
    added: ["if (user && user.active) {", "  log(user);"],
  });
});

test("a commit git can't find, or a folder that isn't a repository, is left as it was", async () => {
  const repo = await repository();
  await repo.commit("Start", { "a.ts": "one\n" });
  const missing = (await committingSession(repo.folder, "Never made")).find(
    (moment) => moment.kind === "commit",
  );
  assert.equal(missing?.title, "Committed: Never made");
  assert.equal(missing?.code, undefined);

  const plain = await realpath(await mkdtemp(path.join(os.tmpdir(), "diffreel-plain-")));
  const outside = (await committingSession(plain, "Start")).find(
    (moment) => moment.kind === "commit",
  );
  assert.equal(outside?.title, "Committed: Start");
  assert.equal(outside?.code, undefined);
});

test("a turn with no edits shows its commit's diff as its code change", () => {
  const at = "2026-12-17T10:00:00Z";
  const code = { file: "/p/app/login.ts", removed: ["a"], added: ["b", "c"] };
  const moments: Moment[] = [
    { id: "a1", session: "s1", at, kind: "ask", title: "fix it with sed" },
    { id: "m1", session: "s1", at, kind: "command", title: "sed -i", command: "sed -i s/a/b/ x" },
    { id: "k1", session: "s1", at, kind: "commit", title: "Committed: Fix", code },
    { id: "a2", session: "s1", at, kind: "ask", title: "and again, by hand" },
    { id: "e2", session: "s1", at, kind: "edit", title: "Edited x.ts", code },
    { id: "k2", session: "s1", at, kind: "commit", title: "Committed: Again", code },
  ];
  const project = draft(moments, { name: "Fix", sessions: [] });
  const shown = project.clips
    .filter((clip) => clip.lane !== "captions")
    .map((clip) => `${clip.moment}:${clip.lane}`);
  assert.deepEqual(shown, [
    "a1:chat",
    "k1:code",
    "k1:terminal",
    "a2:chat",
    "e2:code",
    "k2:terminal",
  ]);
});

test("every moment knows the folder it happened in", async () => {
  const moments = await readMoments(await fixture());
  assert.ok(moments.length > 0);
  assert.deepEqual([...new Set(moments.map((moment) => moment.cwd))], ["/p"]);
});

test("a folder's sessions are listed with the agent that wrote them", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "diffreel-home-"));
  const work = await realpath(await mkdtemp(path.join(os.tmpdir(), "diffreel-work-")));
  const folder = path.join(home, "projects", work.replace(/[^a-zA-Z0-9]/g, "-"));
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, "s1.jsonl"), `${LOG.join("\n")}\n`);
  const before = process.env.CLAUDE_CONFIG_DIR;
  process.env.CLAUDE_CONFIG_DIR = home;
  try {
    const sessions = await listSessions(work);
    assert.deepEqual(
      sessions.map((session) => [session.id, session.agent, session.firstAsk]),
      [["s1", "claude-code", "fix the login bug"]],
    );
  } finally {
    if (before === undefined) delete process.env.CLAUDE_CONFIG_DIR;
    else process.env.CLAUDE_CONFIG_DIR = before;
  }
});

// --- Composition -----------------------------------------------------------

/** The timed elements of a composition, in the order they are painted. */
function timed(html: string) {
  return [...html.matchAll(/<[a-z]+ [^>]*data-clip="([^"]+)"[^>]*>/g)].map(([tag, clip]) => ({
    clip,
    start: Number(tag.match(/data-start="([^"]+)"/)?.[1]),
    length: Number(tag.match(/data-duration="([^"]+)"/)?.[1]),
  }));
}

test("a video becomes a 16:9 composition as long as the video", async () => {
  const project = { ...(await draftProject()), endCard: false };
  const html = composition(project);
  const root = html.match(/<div [^>]*data-composition-id="[^"]+"[^>]*>/)?.[0] ?? "";
  assert.match(root, /data-width="1920"/);
  assert.match(root, /data-height="1080"/);
  assert.match(root, /data-duration="19.5"/);
  assert.match(root, /data-fps="30"/);
  assert.deepEqual(
    timed(html).map(({ clip, start, length }) => [clip, start, length]),
    project.clips
      .filter((clip) => clip.lane !== "captions")
      .concat(project.clips.filter((clip) => clip.lane === "captions"))
      .map((clip) => [clip.id, clip.start, clip.length]),
  );
  assert.match(html, /Fix the login bug/);
});

test("where clips overlap, the one that started last is on top, and words are kept as text", () => {
  const project: Project = {
    format: "diffreel/1",
    name: "Overlap",
    size: { width: 1920, height: 1080 },
    fps: 30,
    sessions: [],
    moments: {
      m1: { id: "m1", session: "s1", at: "", kind: "ask", title: 'Fix <b>login</b> & "logout"' },
      m2: { id: "m2", session: "s1", at: "", kind: "edit", title: "Edited login.ts" },
    },
    clips: [
      { id: "c2", lane: "code", start: 2, length: 2, moment: "m2" },
      { id: "c3", lane: "captions", start: 0, length: 6, text: "Login" },
      { id: "c1", lane: "chat", start: 0, length: 6, moment: "m1" },
    ],
  };
  const html = composition(project);
  assert.deepEqual(
    timed(html).map(({ clip }) => clip),
    ["c1", "c2", "c3"],
  );
  assert.match(html, /Fix &lt;b&gt;login&lt;\/b&gt; &amp; &quot;logout&quot;/);
});

test("the end card follows the video for 2 seconds unless it is turned off", async () => {
  const project = await draftProject();
  const html = composition(project);
  assert.match(html, /data-composition-id="[^"]+"[^>]*data-duration="21.5"/);
  const card = html.match(
    /<[a-z]+ [^>]*data-start="19.5" data-duration="2"[^>]*>[\s\S]*?<\/section>/,
  )?.[0];
  assert.ok(card, "a 2-second card starts where the video ends");
  assert.match(card, /Made with Diffreel/);
  assert.match(card, /diffreel\.vercel\.app/);
  assert.ok(!timed(html).some(({ start }) => start === 19.5), "it is not a clip");
  assert.equal(duration(project), 19.5, "the timeline does not include it");

  const off = composition({ ...project, endCard: false });
  assert.match(off, /data-composition-id="[^"]+"[^>]*data-duration="19.5"/);
  assert.doesNotMatch(off, /Made with Diffreel/);
});

/** A one-clip video showing `moment`, and its composition's visible words, tags removed. */
function shown(
  moment: Omit<Moment, "id" | "session" | "at">,
  text?: string,
  lane: LaneId = "chat",
  shape?: Shape,
): string {
  const project: Project = {
    format: "diffreel/1",
    name: "One frame",
    size: { width: 1920, height: 1080 },
    fps: 30,
    sessions: [],
    moments: { m1: { id: "m1", session: "s1", at: "", ...moment } },
    clips: [{ id: "c1", lane, start: 0, length: 3, moment: "m1", text }],
    endCard: false,
  };
  const body = composition(project, shape).split("<body>")[1] ?? "";
  return body
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
}

test("a code change shows its file, and its lines marked - and +", () => {
  const words = shown({
    kind: "edit",
    title: "Edited login.ts",
    code: {
      file: "/p/src/login.ts",
      removed: ["if (user) {"],
      added: ["if (user && user.active) {", "  start(user);"],
    },
  });
  assert.match(words, /src\/login\.ts/);
  assert.match(words, /^- if \(user\) \{$/m);
  assert.match(words, /^\+ if \(user && user\.active\) \{$/m);
  assert.match(words, /^\+ {3}start\(user\);$/m);
});

test("a long code change is cut to the lines that matter, and says how many are left out", () => {
  const numbered = (sign: string, count: number) =>
    Array.from({ length: count }, (_, n) => `${sign} line ${n + 1}`);
  const many = (removed: number, added: number) =>
    shown({
      kind: "edit",
      title: "Edited app.ts",
      code: {
        file: "app.ts",
        removed: numbered("old", removed).map((line) => line.slice(4)),
        added: numbered("new", added).map((line) => line.slice(4)),
      },
    });

  const mostlyAdded = many(3, 20).split("\n");
  assert.equal(mostlyAdded.filter((line) => line.startsWith("- ")).length, 3);
  assert.deepEqual(
    mostlyAdded.filter((line) => line.startsWith("+ ")),
    ["+ line 1", "+ line 2", "+ line 3", "+ line 4", "+ line 5"],
  );
  assert.ok(mostlyAdded.includes("15 more lines"));

  const mostlyRemoved = many(20, 2).split("\n");
  assert.equal(mostlyRemoved.filter((line) => line.startsWith("- ")).length, 6);
  assert.equal(mostlyRemoved.filter((line) => line.startsWith("+ ")).length, 2);
  assert.ok(mostlyRemoved.includes("14 more lines"));

  assert.ok(!many(1, 2).includes("more line"), "a short change shows every line");
});

test("a test run shows the command, its last output, and Passed or Failed in words", () => {
  const failed = shown({
    kind: "test",
    title: "Run the tests",
    command: "npm test -- login",
    detail: "✔ logs in\n✖ refuses inactive users\n1 failing",
    ok: false,
  });
  assert.match(failed, /^\$ npm test -- login$/m);
  assert.match(failed, /^1 failing$/m);
  assert.match(failed, /^Failed$/m);
  assert.doesNotMatch(failed, /Passed/);

  const passed = shown({ kind: "test", title: "Run the tests", command: "npm test", ok: true });
  assert.match(passed, /^Passed$/m);
  assert.doesNotMatch(passed, /Failed/);

  const command = shown({ kind: "command", title: "List files", command: "ls" });
  assert.match(command, /^\$ ls$/m);
  assert.doesNotMatch(command, /Passed|Failed/);
});

test("a web moment shows the address it looked up", () => {
  const page = shown({ kind: "web", title: "Looked up https://hyperframes.dev/docs/render" });
  assert.match(page, /^hyperframes\.dev\/docs\/render$/m);
  const search = shown({ kind: "web", title: "Looked up ffmpeg h264 crf" });
  assert.match(search, /^ffmpeg h264 crf$/m);
});

test("an ask and a reply read as a conversation, with who said it", () => {
  const ask = shown({
    kind: "ask",
    title: "fix the login bug",
    detail: "fix the login bug\ninactive users can still log in",
  });
  assert.match(ask, /^You asked$/m);
  assert.match(ask, /inactive users can still log in/);

  const reply = shown({
    kind: "reply",
    title: "Fixed it.",
    detail: "Fixed it. Inactive users are refused.",
  });
  assert.match(reply, /^The agent replied$/m);
  assert.match(reply, /Inactive users are refused\./);
});

test("a commit shows its message under the word Committed", () => {
  const commit = shown({
    kind: "commit",
    title: "Committed: Fix login for inactive users",
    command: 'git commit -m "Fix login for inactive users"',
    ok: true,
  });
  assert.match(commit, /^Committed$/m);
  assert.match(commit, /^Fix login for inactive users$/m);
  assert.doesNotMatch(commit, /git commit/, "the message, not the command");
});

test("a commit on the code lane shows its diff from git", () => {
  const diff = shown(
    {
      kind: "commit",
      title: "Committed: Fix login",
      cwd: "/p",
      code: {
        file: "/p/app/login.ts",
        removed: ["if (user) {"],
        added: ["if (user && user.active) {"],
      },
    },
    undefined,
    "code",
  );
  assert.match(diff, /^app\/login\.ts$/m);
  assert.match(diff, /^- if \(user\) \{$/m);
  assert.match(diff, /^\+ if \(user && user\.active\) \{$/m);
  assert.doesNotMatch(diff, /^Committed$/m);
});

test("words given to a clip replace what its frame says, and keep the rest", () => {
  const ask = shown(
    { kind: "ask", title: "fix it", detail: "fix it now please" },
    "Fix the login bug",
  );
  assert.match(ask, /^Fix the login bug$/m);
  assert.doesNotMatch(ask, /please/);

  const run = shown(
    { kind: "test", title: "npm test", command: "npm test", ok: false },
    "First try",
  );
  assert.match(run, /^First try$/m);
  assert.match(run, /^Failed$/m);

  const edit = shown(
    { kind: "edit", title: "Edited a.ts", code: { file: "a.ts", removed: [], added: ["x"] } },
    "The fix",
  );
  assert.match(edit, /^The fix$/m);
  assert.match(edit, /^\+ x$/m);
});

// --- Secrets ----------------------------------------------------------------

test("keys, .env values, random strings, emails and home folders are found", () => {
  const found = (text: string, file?: string) =>
    findSecrets(text, file).map(({ kind, value }) => `${kind}: ${value}`);
  assert.deepEqual(found("export OPENAI_API_KEY=sk-proj-Ab12Cd34Ef56Gh78Ij90Kl12"), [
    "key: sk-proj-Ab12Cd34Ef56Gh78Ij90Kl12",
  ]);
  assert.deepEqual(found("git push https://ghp_0123456789abcdefghijABCDEFGHIJ012345@github.com"), [
    "key: ghp_0123456789abcdefghijABCDEFGHIJ012345",
  ]);
  assert.deepEqual(found("aws configure set aws_access_key_id AKIAIOSFODNN7EXAMPLE"), [
    "key: AKIAIOSFODNN7EXAMPLE",
  ]);
  assert.deepEqual(found("DATABASE_PASSWORD=hunter2hunter2"), ["env value: hunter2hunter2"]);
  assert.deepEqual(found('export STRIPE_SECRET="whsec_live_x"'), ["env value: whsec_live_x"]);
  assert.deepEqual(found("SITE_NAME=Diffreel", ".env.local"), ["env value: Diffreel"]);
  assert.deepEqual(found('const client = new Client({ apiKey: "a1b2c3d4e5" });'), [
    "env value: a1b2c3d4e5",
  ]);
  assert.deepEqual(found("token 9fK2mQ7xLp3vR8tY1wZ6bN4cH0jD5sGe in the header"), [
    "random string: 9fK2mQ7xLp3vR8tY1wZ6bN4cH0jD5sGe",
  ]);
  assert.deepEqual(found("Mail ada.lovelace@fastmail.com about it"), [
    "email: ada.lovelace@fastmail.com",
  ]);
  assert.deepEqual(found("cd /Users/ada/Documents/app && ls /home/dev/.ssh"), [
    "home folder: ada",
    "home folder: dev",
  ]);
});

test("ordinary code and output are not taken for secrets", () => {
  const ordinary = [
    'import { useTimelinePlayheadState2 } from "../../editor/ui/timeline-controller-v2";',
    "const token = await getToken(request);",
    'const config = { key: "row", type: "password", placeholder: "Your API key" };',
    "export const DEFAULT_THEME = { mode: 'dark', palette: 'ink' };",
    "NODE_ENV=production PORT=3000 npm run start",
    "[main 1a2b3c4] Check the user is active",
    "app/landing/bento/code-tile.tsx | 12 ++++++------",
    "node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
    "✓ a draft keeps the best turns that fit the length (0.412ms)",
    "git remote add origin git@github.com:diffreel/diffreel.git",
    "Installed react@19.2.8 and @types/node@22.10.1",
    "https://diffreel.vercel.app/assets/og/share-card-1200x630.png",
    ".tl__head { will-change: transform; transform: translateX(calc(var(--x) * 1px)); }",
    "const passwordField = form.elements.namedItem('password');",
    "ls /Users/Shared && echo $HOME/projects",
    "S=/private/tmp/claude-501/s/383240661211/scratchpad; cd ~/Documents",
    "commit 52d824114f727ee026eb3737264c7afdc8f302b2",
    "52d824114f727ee026eb3737264c7afdc8f302b2\trefs/heads/main",
    "52d824114f727ee026eb3737264c7afdc8f302b2\tHEAD",
  ];
  for (const line of ordinary) assert.deepEqual(findSecrets(line), [], line);
});

/** A video with a key, a password, an email and a home folder planted in what it shows. */
function plantedVideo(): Project {
  const at = "2026-12-17T10:00:00Z";
  return {
    format: "diffreel/1",
    name: "Planted",
    size: { width: 1920, height: 1080 },
    fps: 30,
    sessions: [{ id: "s1", path: "s1.jsonl" }],
    moments: {
      m1: {
        id: "m1",
        session: "s1",
        at,
        kind: "ask",
        title: "Use sk-ant-api03-AbCdEf0123456789XyZaBcD for it",
      },
      m2: {
        id: "m2",
        session: "s1",
        at,
        kind: "command",
        title: "cat /Users/ada/app/.env",
        command: "cat /Users/ada/app/.env",
        detail: "DATABASE_PASSWORD=hunter2hunter2\nPORT=3000",
        cwd: "/Users/ada/app",
      },
      m3: {
        id: "m3",
        session: "s1",
        at,
        kind: "edit",
        title: "Edited mail.ts",
        cwd: "/Users/ada/app",
        code: {
          file: "/Users/ada/app/src/mail.ts",
          removed: [],
          added: ['const to = "ada.lovelace@fastmail.com";'],
        },
      },
      m4: {
        id: "m4",
        session: "s1",
        at,
        kind: "reply",
        title: "Done",
        detail: "It logs in with hunter2hunter2 now.",
      },
    },
    clips: [
      { id: "c1", lane: "chat", start: 0, length: 3, moment: "m1" },
      { id: "c2", lane: "terminal", start: 3, length: 3, moment: "m2" },
      { id: "c3", lane: "code", start: 6, length: 3, moment: "m3" },
      { id: "c4", lane: "chat", start: 9, length: 3, moment: "m4" },
      { id: "c5", lane: "captions", start: 0, length: 12, text: "Mail ada.lovelace@fastmail.com" },
    ],
  };
}

test("a video's secrets are listed with the clips they show in, and drawn as dots", () => {
  const project = plantedVideo();
  const list = secretsIn(project);
  assert.deepEqual(
    list.map(({ kind, clips, count }) => ({ kind, clips, count })),
    [
      { kind: "key", clips: ["c1"], count: 1 },
      { kind: "home folder", clips: ["c2"], count: 1 },
      { kind: "env value", clips: ["c2", "c4"], count: 2 },
      { kind: "email", clips: ["c3", "c5"], count: 2 },
    ],
  );
  assert.equal(list[0]?.preview, "sk-a…cD");
  assert.ok(list.every((each) => /^[0-9a-f]{4}$/.test(each.id)));

  const html = composition(project);
  for (const value of ["sk-ant-api03", "hunter2hunter2", "ada.lovelace", "/Users/ada"]) {
    assert.ok(!html.includes(value), `${value} is not in the composition`);
  }
  assert.match(html, /DATABASE_PASSWORD=••••/);
  assert.match(html, /src\/mail\.ts/, "the file is still named from the folder worked in");

  const email = list[3]?.id ?? "";
  const allowed = allowSecret(project, email);
  assert.equal(allowed.note, "Let ada.…om (email) through; it shows in 2 places.");
  assert.match(composition(allowed.project), /ada\.lovelace@fastmail\.com/);
  assert.equal(secretsIn(allowed.project)[3]?.allowed, true);
  assert.equal(project.secrets, undefined, "the video it was given is untouched");
  const hidden = hideSecret(allowed.project, email);
  assert.equal(hidden.note, "Hid ada.…om (email) again.");
  assert.ok(!composition(hidden.project).includes("ada.lovelace"));
  assert.throws(() => allowSecret(project, "zzzz"), /There is no secret "zzzz"/);
});

// --- Footage ----------------------------------------------------------------

const RECORDING = { file: "../recordings/demo.mov", duration: 8, audio: true };

test("footage goes on its own lane, from its in-point, for as long as the file lasts", async () => {
  const project = draft(await readMoments(await fixture()), {
    name: "x",
    length: 60,
    sessions: [],
  });
  const end = duration(project);
  const added = addFootage(project, RECORDING, { from: 2 });
  const clip = added.project.clips.find((each) => each.lane === "footage");
  assert.deepEqual(clip, {
    id: clip?.id,
    lane: "footage",
    start: end,
    length: 6,
    footage: { file: "../recordings/demo.mov", from: 2, duration: 8, audio: true },
  });
  assert.equal(
    added.note,
    `Added ${clip?.id} (demo.mov from 0:02.0) at ${time(end)} on the footage lane; the video is now ${time(end + 6)} long.`,
  );
  assert.equal(project.clips.length + 1, added.project.clips.length, "the input is untouched");

  const early = addFootage(project, RECORDING, { at: 0, length: 3 });
  assert.equal(duration(early.project), end + 3, "added at a time, it pushes later clips back");

  assert.throws(() => addFootage(project, RECORDING, { from: 8 }), /demo\.mov is 8 s long/);
  assert.throws(
    () => addFootage(project, RECORDING, { from: 2, length: 7 }),
    /demo\.mov is 8 s long/,
  );
});

test("trimming footage keeps it inside its file, and splitting it moves the second half's in-point", async () => {
  const project = draft(await readMoments(await fixture()), {
    name: "x",
    length: 60,
    sessions: [],
  });
  const added = addFootage(project, RECORDING, { from: 2, length: 4 });
  const id = added.project.clips.find((each) => each.lane === "footage")?.id ?? "";
  assert.equal(trimClip(added.project, id, 6).project.clips.find((c) => c.id === id)?.length, 6);
  assert.throws(
    () => trimClip(added.project, id, 6.5),
    new RegExp(`${id} can last at most 6 s: demo\\.mov ends there`),
  );

  const start = added.project.clips.find((each) => each.id === id)?.start ?? 0;
  const split = splitClip(added.project, id, start + 1.5).project;
  const halves = split.clips.filter((each) => each.lane === "footage");
  assert.deepEqual(
    halves.map((each) => [each.length, each.footage?.from]),
    [
      [1.5, 2],
      [2.5, 3.5],
    ],
  );
  assert.equal(label(split, halves[0] as Clip), "demo.mov");
});

test("footage plays its part of its file in the composition, with its sound when it has any", async () => {
  const project = draft(await readMoments(await fixture()), {
    name: "x",
    length: 60,
    sessions: [],
  });
  const added = addFootage(project, RECORDING, { from: 2, length: 4 }).project;
  const clip = added.clips.find((each) => each.lane === "footage") as Clip;
  const name = footageName(RECORDING.file);
  assert.match(name, /^footage\/[0-9a-f]{8}\.mov$/);
  assert.equal(footageName(RECORDING.file), name, "the same file always has the same name");

  const html = composition(added);
  const timing = `data-start="${clip.start}" data-duration="4" data-media-start="2"`;
  assert.ok(
    html.includes(
      `<video class="clip frame frame--footage" id="clip-${clip.id}" data-clip="${clip.id}" src="${name}" ${timing} muted playsinline></video>`,
    ),
    "the picture, muted, as HyperFrames wants it",
  );
  assert.ok(
    html.includes(`<audio id="audio-${clip.id}" src="${name}" ${timing} data-volume="1"></audio>`),
    "the sound, on its own element",
  );

  const silent = addFootage(project, { ...RECORDING, audio: false }).project;
  assert.ok(!composition(silent).includes("<audio"), "a file with no sound gets no audio element");
});

test("a footage clip with no file is refused when the video is read", () => {
  const video = {
    format: "diffreel/1",
    moments: {},
    clips: [{ id: "c1", lane: "footage", start: 0, length: 2 }],
  };
  assert.throws(() => validate(video), /c1 is footage but names no file/);
});

// --- Shapes -----------------------------------------------------------------

test("each shape is a composition of its own size, with long code wrapped to its width, never cut", async () => {
  const project = { ...(await draftProject()), endCard: false };
  for (const [shape, width, height] of [
    ["16:9", 1920, 1080],
    ["1:1", 1080, 1080],
    ["9:16", 1080, 1920],
  ] as const) {
    const root = composition(project, shape).match(/<div [^>]*data-composition-id[^>]*>/)?.[0];
    assert.match(root ?? "", new RegExp(`data-width="${width}" data-height="${height}"`), shape);
  }

  const long =
    "const session = await readSession(request.headers.cookie, { refresh: true, maxAge: 3600 });";
  for (const [shape, columns] of [
    ["16:9", 61],
    ["1:1", 33],
    ["9:16", 33],
  ] as const) {
    const rows = shown(
      {
        kind: "edit",
        title: "Edited auth.ts",
        code: { file: "auth.ts", removed: [], added: [long] },
      },
      undefined,
      "code",
      shape,
    )
      .split("\n")
      .slice(1);
    assert.ok(rows.length > 1, `${shape}: wrapped onto more rows`);
    assert.ok(
      rows.every((row) => row.length <= columns),
      `${shape}: every row fits ${columns} characters`,
    );
    const squeezed = (text: string) => text.replace(/\s+/g, "");
    assert.equal(
      squeezed(rows.join("").replace(/^\+ /, "")),
      squeezed(long),
      `${shape}: nothing cut`,
    );
    assert.ok(!rows.some((row) => /coo$/.test(row)), `${shape}: no word is broken in two`);
  }
});

test("a tall video shows more of a long change than a wide one", () => {
  const lines = (count: number) => Array.from({ length: count }, (_, n) => `line ${n + 1}`);
  const change = { file: "app.ts", removed: lines(3), added: lines(20) };
  const wide = shown(
    { kind: "edit", title: "Edited app.ts", code: change },
    undefined,
    "code",
    "16:9",
  );
  const tall = shown(
    { kind: "edit", title: "Edited app.ts", code: change },
    undefined,
    "code",
    "9:16",
  );
  assert.ok(wide.includes("15 more lines"));
  assert.ok(tall.includes("+ line 13") && !tall.includes("+ line 14"));
  assert.ok(tall.includes("7 more lines"));
});
