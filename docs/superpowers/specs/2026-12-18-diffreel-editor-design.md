# Diffreel editor: design

Agreed with the owner on 2026-12-17 and 2026-12-18. The name stays Diffreel: a rename to Reelcode was agreed and built on 2026-12-18, then turned back by the owner the same day.

## Intent

Developers do hours of work with an AI coding agent and have nothing to show for it but a log. Diffreel turns that session into a short video they would post: what was asked, what changed in the code, the test that went green. It is a harness for video editing, the way Claude Code is a harness for coding: one project file, a set of editing tools, an editor to see and touch the result, and an agent that calls the tools. The agent is the developer's own Claude Code or Codex, not ours.

The first version is done when the owner's next LinkedIn or X video is made in Diffreel: the agent cuts it from a session, the owner fixes it in the editor, and exports an MP4. Until now that took screen recordings, title cards rendered by hand and ffmpeg.

## Goals

- Read a coding session (Claude Code, Codex, Gemini CLI) and draft a short video from it with no model.
- One video file that the command line, the agent and the editor all change through the same edit rules, with one shared undo history.
- An editor in the browser: player, timeline, and a live list of the changes the agent makes.
- Export a finished MP4 in 16:9, 1:1 and 9:16 from one timeline.
- Hide secrets before anything is exported.
- The developer's own video files (screen recordings, camera, title cards) on a footage lane.

## Non-goals for the first version

- Generated footage, voice or music, and any credit system.
- Voiceover of any kind. The voice lane stays empty; recording your own voice comes next.
- An agent box inside the editor. The developer asks in their own Claude Code; the editor shows what changed.
- Cursor, Kiro, Copilot and Devin sessions (they come after, in that order). Windsurf only if it gets an export: its history is encrypted.
- Windows (after macOS and Linux).
- Accounts, payment, hosting, share links.

## Anti-goals: failures even if it works

- A video that leaks a key, a token, an email or the developer's username.
- Any network call: no analytics, crash reports or update checks. Sessions and videos never leave the machine.
- An editor preview that differs from the exported file.
- A tool that eats memory: the owner's machine has 8 GB. The editor runs on a built server, never a development server, and stops when the editor is closed.
- Claiming support that does not exist. The landing page marks agents that are not read yet as "soon".
- "Sign in with Claude", or running on someone's Pro or Max plan. Anthropic does not allow it for other companies' apps.

## Constraints

- Node 22 or later, TypeScript run directly by Node (type stripping), no build step for the command line.
- MIT licence. Dependencies must allow that: HyperFrames is Apache-2.0. Remotion is ruled out (paid licence for companies of four or more).
- Free, no accounts, installed with `npx diffreel`, ffmpeg bundled in the package.
- The design rules in `skills.md` apply to the editor screen and to the video frames: tokens in `app/app.css`, two fonts, Pikaicons, sentence case, one filled button (Export).
- A Claude Code session can be 300 MB and compacted many times. Compaction deletes nothing from the log: the log is read, never the summaries.

## Approaches considered

**Who runs the agent**

1. *Chosen:* the developer's own agent. Diffreel ships a command (`diffreel`) and a skill that teaches the agent to use it, the way Cardboard ships `cb`. No model hosting, no API bill, nothing against Anthropic's rules.
2. An agent built into the app through the Agent SDK. Needs the developer's API key or our money, and accounts. Rejected for the first version.
3. "Sign in with Claude" inside the app. Not allowed for third-party apps since February 2026.

**Where the editor runs**

1. *Chosen:* `diffreel open <video>` starts a small local server and opens the editor in the browser. It watches the video file, so the agent's edits appear as they happen.
2. A desktop app (Electron or Tauri): much more to build and ship.
3. The hosted site reading local files: Chrome only, and fragile.

**Renderer**

1. *Chosen:* HyperFrames: HTML compositions rendered frame by frame in headless Chrome and encoded with ffmpeg, Apache-2.0, actively developed, and its skills are installed on this machine. The same HTML plays live in a browser, so the editor's player and the export are one piece of code.
2. Revideo (MIT): no release in five months.
3. Remotion: licence fee for companies.

**What a frame shows**

1. *Chosen:* one thing fills the frame at a time (the ask as a chat message, the code change, the test run), cutting between lanes, with the caption at the foot. Readable on a phone, where these videos are watched.
2. The whole editor window with the active pane lit: unreadable at phone size.
3. Split screen: half the size for each.

## Decisions

### The video file

- One JSON file per video in the project's `videos/` folder, named `<name>.diffreel.json`, format id `diffreel/1`. Diffreel never commits it.
- Six lanes: chat, code, terminal, browser, voice, captions, plus a footage lane for video files.
- A clip has an id, a lane, a start and a length in seconds, and either a moment it shows, words (captions), or a footage file with its in-point.
- The file carries only the moments its clips use, so it stands alone.
- When clips on different lanes overlap, the one that started last fills the frame; captions always sit on top of it. (Builder's call, made while writing this.)
- Every change goes through the edit functions; nobody writes the file by hand. Removing or trimming closes the gap and resizes the caption over it.
- One history file beside each video records every change, by the agent or by hand. `diffreel undo` / `redo` and the editor's undo button step through the same history.

### Sources

- Claude Code, Codex and Gemini CLI in the first version. The research behind the order: Codex (`~/.codex/sessions`, JSONL with prompts, commands and ready-made patches) and Gemini CLI (`~/.gemini/tmp/*/chats`) are small jobs; Cursor is medium to large (undocumented SQLite that changes between versions); Kiro and Copilot medium; Devin's API returns only the chat.
- Several sessions can make one video, joined in time order.
- Code changes come from three places: edits recorded in the log, each commit's full diff from git (matched by its message in the session's folder), and Claude Code's file backups. Changes made through shell commands and never committed cannot be recovered, and the editor says so plainly.
- Gemini CLI is tested on example files written for the tests: the owner does not use it.

### Secrets

- Caught: known token formats, values from `.env` files and `export` lines, long random-looking strings, email addresses, and the home folder path (it shows the username).
- Each is replaced with `••••` in the text itself, not blurred, so it cannot be recovered from the video.
- The editor lists every catch with a count, and one can be let through on purpose. Export waits until the list has been seen.

### The editor

- A page in the browser, served locally by `diffreel open`, light, and it stops when closed.
- Player, timeline, and a panel that lists each change the agent makes as it happens, with undo. Selecting a clip swaps the panel for that clip's details.
- No agent box in the first version.
- Dragging, trimming and splitting use the same edit functions as the command line.

### Export

- HyperFrames renders on the machine, ffmpeg bundled. H.264 MP4 at 30 fps.
- 16:9, 1:1 and 9:16 from one timeline. A shape is a layout rule: code is wrapped again for each shape, never shrunk.
- An end card, "Made with Diffreel" with the site address (the Vercel one until a domain is bought), on by default and easy to turn off. Never a mark over the video itself. It lasts 2 seconds, is added at export and shows at the end of the player, not as a clip. (Length and placement: builder's call.)

### Name and landing page

- The product stays Diffreel, by the owner's choice. The domain is left for later; until then the site stays on its Vercel address.
- The npm name `diffreel` is taken by another tool that turns code changes into videos, so the package needs a scope (for example `@diffreel/cli`) or another name before publishing. Open, to settle before ticket 20.
- Until release the landing page keeps its waitlist, on a hosted database (Turso with the existing Drizzle code), because the posts link to it. At release the main button becomes "Install Diffreel" with the `npx` command.
- The "Works with" line marks Cursor, Devin and Kiro as "soon" until each reads real sessions.

### Platforms and privacy

- macOS and Linux first, Windows after.
- No network calls at all. The README says so.

## What exists today

Built on 2026-12-17 under the old name, with 10 passing tests, not yet committed:

- `app/editor/core/types.ts`: the file format.
- `app/editor/core/sessions.server.ts`: reads Claude Code logs into moments. It reads a 299 MB log, compacted 15 times, in under a second.
- `app/editor/core/draft.ts`: the first cut, scoring each turn (a failed check fixed by a later passing one scores highest).
- `app/editor/core/edit.ts`: remove, trim, move, split, caption, text, add.
- `cli/diffreel.ts` and `.claude/skills/diffreel/SKILL.md`: the command and the skill that teaches it.

## Order of work

1. One reader per agent, moments that know their folder, and the waitlist on Turso (done).
2. Export: one MP4 from a video file in one size through HyperFrames. The riskiest part, and the player reuses it.
3. Code changes from git.
4. The editor screen, opened by `diffreel open`, updating as the file changes, with the change list and undo.
5. Hiding secrets, with export blocked until the list is seen.
6. Footage lane.
7. The 1:1 and 9:16 shapes.
8. Codex and Gemini CLI.
9. Publish to npm.

The landing page's waitlist database can be done at any point before the posts go out.

## Left to the builder

- How each lane looks in a frame, within `skills.md`: the chat message, the diff, the terminal run, the caption.
- How a video file becomes a HyperFrames composition, and how the editor's player shows it.
- How the server tells the editor the file changed (for example server-sent events), and the history file's format.
- How a footage clip is trimmed and whether its sound plays (default: it does).
- Scoring details in the draft, and default lengths per platform (60 seconds now).
- Where the moment's working folder is stored so commits can be found in the right repo.

## Steps only the owner can take

- Create the Turso database and add its address and token to Vercel.
