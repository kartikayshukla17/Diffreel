# Diffreel editor: tickets

Broken down from `2026-12-18-diffreel-editor-spec.md`. Each ticket is a vertical slice: it works end to end and can be checked on its own. Tickets are grouped into **sets**, and each set ends with a test you can run before the next one starts.

Numbers follow the order of work: a ticket only depends on lower numbers. Tickets in the same set with no edge between them can be built in parallel.

**For whoever builds these:** the owner's machine has 8 GB. Never start a development server, preview server or production build without asking first; prefer tests and type checks. Every ticket ends with tests passing, types checking and lint clean.

---

## Set 1: Ready to build on

### 01: The `diffreel` command, tested end to end

**What to build:** The command is `diffreel`, video files end in `.diffreel.json` with format id `diffreel/1`, and end-to-end tests run the real command against an example session. (A rename to Reelcode was built here and turned back by the owner on 2026-12-18.)

**Blocked by:** None (can start immediately).

**Status:** done

- [x] `diffreel help`, `sessions`, `moments`, `new`, `show` and every edit command work
- [x] New videos are written as `videos/<name>.diffreel.json` with format id `diffreel/1`
- [x] End-to-end tests run the command in a temporary folder and check its output and files

### 02: Agents Diffreel can't read yet say "soon"

**What to build:** The landing page's "Works with" line marks Cursor, Devin and Kiro as "soon", and the design rules say so.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] Cursor, Devin and Kiro show "soon" in the "Works with" line, readable and not by colour alone, and still in the agreed order
- [x] The screen-reader sentence says the same
- [x] The design rules have the rule and a dated line in their decisions

### 03: One reader per agent, and moments know their folder

**What to build:** A prefactor that changes nothing visible. Session reading goes behind one interface with one reader per agent; Claude Code's is the first. Every moment records the working folder it happened in, so later tickets can find commits in the right repository.

**Blocked by:** 01.

**Status:** done

- [x] Reading a session goes through one interface: given a session, return its moments in order; listing goes through one interface per agent
- [x] Claude Code is the only reader, and every existing test still passes unchanged in meaning
- [x] Each moment carries its working folder from the log
- [x] A test shows the working folder on moments from an example log

### 04: A waitlist that saves on Vercel

**What to build:** Joining the waitlist on the live site saves the entry in a hosted database, so the people who come from the posts are not lost.

**Blocked by:** None (can start immediately). Needs the owner to create the Turso database and add its address and token to Vercel.

**Status:** done in code; live once the owner adds the Turso database to Vercel

- [x] The waitlist uses Turso through the existing Drizzle setup, with the address and token read from settings, never written in code
- [x] Locally it still works with no hosted database set up
- [x] A failed save still shows the existing "Not sent" message, and nothing typed is lost
- [x] Joining twice with one email keeps one entry

**Test this set:** run `npm test`; run `node cli/diffreel.ts sessions` and `new` on a session and check the file name and format; read the landing page in light and dark and check the name and the "soon" marks; after the owner's database step, join the waitlist on the live site and see the entry in Turso.

---

## Set 2: The first video you can post

### 05: Export a plain 16:9 MP4

**What to build:** `diffreel export <video>` renders the video to an MP4 on this machine through HyperFrames: one frame filled by one clip at a time, the caption on top. Frames can be plain for now; this slice proves the path from video file to posted file.

**Blocked by:** 01.

**Status:** done

- [x] A video file becomes a HyperFrames composition for 16:9, from the core
- [x] When clips on different lanes overlap, the one that started last fills the frame, and captions sit on top
- [x] Export writes H.264 MP4 at 30 fps next to the video file and prints its path
- [x] Export shows progress while it runs
- [x] Missing Chrome or ffmpeg gives a sentence saying what to install, not a stack trace
- [x] One smoke test renders a 3-second example video and checks the MP4's length, size and one frame

### 06: Frames that look designed, for each lane

**What to build:** Each lane's frame looks finished and reads on a phone. An ask is a chat message; a code change shows removed and added lines with `-` and `+`, not colour alone; a test run shows the command and a pass or fail word with an icon; a web moment shows the address; captions sit at the foot.

**Blocked by:** 05.

**Status:** done

- [x] Every lane's frame uses the editor tokens, the two fonts and Pikaicons from the design rules
- [x] A long diff or output is cut to the lines that matter, never shrunk below a readable size
- [x] A failed test and a later passing one read clearly in words or icons
- [x] Text in every frame meets 4.5:1 contrast, measured
- [x] Stills of each kind of frame are checked by eye before the ticket closes

### 07: The end card

**What to build:** Exports end with a 2-second "Made with Diffreel" card with the site address, on by default and easy to turn off.

**Blocked by:** 05.

**Status:** done

- [x] The end card is added at export and is not a clip on the timeline
- [x] The video file records whether it is on; a command option turns it off
- [x] It shows the Vercel address until a domain exists
- [x] The smoke test checks the length with and without it

**Test this set:** make a cut of a real session, run `diffreel export` on it, and watch the MP4 on your phone. This is the first video you could post.

---

## Set 3: The real code, and safe edits

### 08: Code changes from git

**What to build:** Commits in a session bring their real diffs into the video, so sessions where code changed through shell commands still show code. When some work can't be shown, Diffreel says so.

**Blocked by:** 03.

**Status:** done

- [x] A commit moment is matched to its commit by its message in the moment's working folder, and carries that commit's diff, capped like other code changes
- [x] The first cut treats a commit's diff as a code change when the turn has no edits
- [x] `new` says how many scenes have no code to show because work was never committed
- [x] A folder that is not a git repository, or a commit that can't be found, leaves the moment as it was with no error
- [x] Tests run against a temporary git repository

### 09: Undo and redo, shared by everyone

**What to build:** Every change to a video, by the agent or by hand, can be undone and redone, from one history kept beside the video.

**Blocked by:** 01.

**Status:** done

- [x] Every edit appends to a history file beside the video, with the sentence it printed
- [x] `diffreel undo` and `diffreel redo` step through it and print what they undid or redid
- [x] A new edit after an undo drops the undone steps
- [x] Undo with nothing to undo says so and changes nothing
- [x] The skill teaches undo and redo

**Test this set:** make a new cut of this project's own long session and check that `show` now has code clips from its commits; export it and watch the code frames; make three edits, undo two, redo one, and `show` after each.

---

## Set 4: The editor

### 10: Open the video in the editor

**What to build:** `diffreel open <video>` starts a small local server and opens the editor in the browser: a player that plays the same composition the export renders, and a timeline showing every clip on its lane with the playhead. The server stops when the editor closes.

**Blocked by:** 05.

**Status:** ready-for-agent

- [ ] The player shows the same frames the export renders, checked against one exported frame
- [ ] The timeline shows every lane and clip with times, and the playhead moves with playback
- [ ] Space plays and pauses; the arrow keys move the playhead
- [ ] The server is the built editor, never a development server, and exits when the page closes
- [ ] The editor follows the editor frame, tokens and states in the design rules, including loading and error states

### 11: The editor follows the agent, live

**What to build:** While Claude edits the video in the terminal, the editor updates on its own, and its panel lists each change as it happens with an undo button.

**Blocked by:** 09, 10.

**Status:** ready-for-agent

- [ ] The server watches the video file and the page updates within a second of a change
- [ ] The panel lists changes from the shared history, newest first, with their sentences
- [ ] Undo in the panel undoes the same step `diffreel undo` would
- [ ] A half-written or broken file never blanks the editor: it keeps the last good video and says what's wrong

### 12: Edit by hand on the timeline

**What to build:** Drag a clip to move it, drag its edge to trim it, split it at the playhead, delete it; select a clip to see its details in the panel. Every hand edit uses the same rules as the command line and lands in the same history.

**Blocked by:** 09, 10.

**Status:** ready-for-agent

- [ ] Moving, trimming, splitting and deleting use the core's edit functions; a refused edit shows its sentence and changes nothing
- [ ] Every hand edit is saved at once and undoable from the panel and from `diffreel undo`
- [ ] Selecting a clip swaps the panel for its details; leaving the selection brings the change list back
- [ ] Trimming and moving also work from the keyboard or fields, not only by dragging
- [ ] The playhead and dragged clips follow the pointer exactly, with no easing

**Test this set (needs the editor server, so ask first):** run `diffreel open` on a video, ask Claude Code to remove a scene and rewrite a caption, and watch the editor change; undo one change in the panel; drag and trim a clip by hand, then run `diffreel show` and check it matches.

---

## Set 5: Safe to post

### 13: Hide secrets, and make export wait

**What to build:** Before anything is exported, Diffreel finds keys, tokens, `.env` values, long random strings, emails and the home folder path, replaces each with `••••` in the text frames are drawn from, and lists them. Export waits until the list has been seen.

**Blocked by:** 05.

**Status:** ready-for-agent

- [ ] Each of the five kinds is caught in example text, and ordinary code is not caught (tests for both)
- [ ] Catches are replaced in the composition's text, so no frame contains the original
- [ ] `diffreel secrets <video>` lists every catch with a count; one can be let through on purpose, and that is recorded in the video file
- [ ] `export` refuses to run until the list has been seen, and says how to see it
- [ ] A test exports a video with a planted key and checks no frame text contains it

### 14: Secrets in the editor

**What to build:** The editor shows the list of catches, lets one through on purpose, and the Export button waits until the list has been seen.

**Blocked by:** 10, 13.

**Status:** ready-for-agent

- [ ] The editor shows the count and the list, each with where it appears
- [ ] Letting one through or hiding it again updates the video file and the player
- [ ] Export in the editor is held until the list is seen, with a sentence saying why

**Test this set:** plant a fake key and your email in an example session, make a video from it, check `diffreel secrets` and the editor list them, try to export before and after seeing the list, and check the MP4 shows only dots.

---

## Set 6: Footage and every shape

### 15: Your own video files, from the command line

**What to build:** `diffreel footage add <video> <file> [--at time]` puts a screen recording, camera clip or title card on the footage lane. It plays in the player and the export with its sound, and can be trimmed.

**Blocked by:** 05.

**Status:** ready-for-agent

- [ ] The footage lane exists in the file format, the edit rules and the composition
- [ ] A footage clip records its file and in-point; trimming changes what part plays
- [ ] Its sound plays in the player and is in the exported MP4
- [ ] A missing or unreadable file gives a sentence saying so, and nothing changes

### 16: Footage in the editor

**What to build:** Drag a video file into the editor to add it at the playhead, and trim it on the timeline like any clip.

**Blocked by:** 12, 15.

**Status:** ready-for-agent

- [ ] Dropping a file adds a footage clip at the playhead through the same edit function as the command
- [ ] Footage clips trim and move like other clips and land in the shared history
- [ ] There is also a way to add footage without dragging

### 17: Square and vertical videos

**What to build:** Export and preview in 1:1 and 9:16 from the same timeline, with code wrapped again for each shape rather than shrunk.

**Blocked by:** 06.

**Status:** ready-for-agent

- [ ] `export --size 16:9|1:1|9:16` and a size choice in the editor
- [ ] Code and output are wrapped again for each shape, at a readable size
- [ ] Captions and the end card fit every shape
- [ ] Stills of each lane in each shape are checked by eye

**Test this set:** add one of your screen recordings to a video with the command, then drag another in from the editor; export it in all three shapes and watch each on your phone.

---

## Set 7: More agents

### 18: Codex sessions

**What to build:** Sessions from Codex are listed and cut just like Claude Code's, with its patches as code changes.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] `diffreel sessions` lists Codex sessions for the folder, marked as Codex
- [ ] Prompts, commands with pass or fail, patches as code changes and times are read from Codex logs
- [ ] Tests use example Codex logs written the way Codex writes them
- [ ] One video can join a Claude Code session and a Codex session in time order

### 19: Gemini CLI sessions

**What to build:** Sessions from Gemini CLI are listed and cut the same way.

**Blocked by:** 03.

**Status:** ready-for-agent

- [ ] `diffreel sessions` lists Gemini CLI sessions for the folder, marked as Gemini
- [ ] Prompts, edits, commands and times are read from Gemini CLI chat files
- [ ] Tests use example Gemini CLI files (the owner does not use it, so there are no real ones)

**Test this set:** make a video from one of your Codex sessions in `~/.codex/sessions`, and one that joins it with a Claude Code session.

---

## Set 8: Release

### 20: Ship on npm

**What to build:** `npx diffreel` installs and runs everything (the command, the built editor and ffmpeg) on macOS and Linux, and makes no network calls.

**Blocked by:** 07, 08, 11, 12, 14, 16, 17, 18, 19.

**Status:** ready-for-agent

- [ ] The package includes the built editor and an ffmpeg for macOS and Linux, and nothing else needs installing
- [ ] The package name is settled first: `diffreel` is taken on npm, so a scope (for example `@diffreel/cli`) or another name
- [ ] `npx diffreel` works from a clean folder on macOS and on Linux (CI)
- [ ] A test runs the end-to-end commands with the network blocked and they all pass
- [ ] The README says what it does, how to start, and that nothing leaves the machine; MIT licence file present
- [ ] The skill is part of the package, with how to add it to Claude Code

### 21: The landing page offers the install

**What to build:** The landing page's main button becomes "Install Diffreel" with the `npx` command, and the waitlist is retired.

**Blocked by:** 20.

**Status:** ready-for-agent

- [ ] The main action everywhere on the page is "Install Diffreel", with the command shown and copyable
- [ ] The waitlist form and its questions are replaced or removed, with the design rules updated
- [ ] "Works with" shows only the agents Diffreel really reads, and "soon" for the rest

**Test this set:** in an empty folder on another machine (or a fresh user), run `npx diffreel sessions`, make, edit, open and export a video; then check the landing page's button and command.
