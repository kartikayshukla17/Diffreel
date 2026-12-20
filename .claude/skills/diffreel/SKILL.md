---
name: diffreel
description: Make, edit and export Diffreel videos of AI coding sessions with the `diffreel` command - list sessions, find moments, draft a cut, remove, trim, move, split and caption clips, undo and redo, then export an MP4. Use when someone asks for a video, reel or recap of a coding session, or a .diffreel.json file is in view.
---

# Diffreel

A Diffreel video is one file, `videos/<name>.diffreel.json`, made from Claude Code session logs. You change it only through the `diffreel` command. The editor screen reads the same file, so the person sees each change, and each command prints one sentence saying what changed: pass that sentence on.

Run it as `node cli/diffreel.ts` inside the Diffreel repo, or `diffreel` where it is installed. Run it from the folder the session was worked in: sessions are found by folder.

## The loop

1. `diffreel sessions`: this folder's sessions, newest first, with their first prompt.
2. `diffreel new <session> --length 60 --name "Fix the login bug"`: a first cut. It keeps each turn's ask, its biggest edits, the test that settled it and the commit, and drops what does not fit. Several sessions can go in one video: list them all. Commits bring their real diff from git, so work done through shell commands still shows code; if `new` says some scenes show no code, pass that sentence on: that work was never committed.
3. `diffreel show <video>`: every clip with its time, lane and id. Read it before changing anything; ids are what the other commands take.
4. Change what the person asks, one command at a time, then `show` again. If the person wants to watch, run `diffreel open <video>` in the background first: the editor opens in their browser, follows every command you run within a second, and lists each change with undo. It stops when they close the page. Edits they make there by hand land in the same file and history, so `show` before changing anything after they have used it.
5. `diffreel secrets <video>`: what the video hides. Keys, private settings, long random strings, emails and home folder names are drawn as dots in every frame and in the editor. Show the person the list it prints (each catch by its kind, the start and end of it, and the clips it shows in) and ask whether any should show as it is. Let one through only when they say so: `diffreel secrets <video> --allow <id>`, undone with `--hide <id>` or `undo`. Export waits until the list has been seen, and again whenever an edit brings in a new one.
6. `diffreel export <video>`: the MP4, written next to the video file and made on this machine. It prints progress, then the file's path: pass the path on. It ends with a 2-second "Made with Diffreel" card unless the person turns it off with `--no-end-card`, which the video file remembers (`--end-card` turns it back on). If export says Chrome or ffmpeg is missing, pass on the sentence: it says what to install. For a square or tall video add `--size 1:1` or `--size 9:16`: the same timeline, with code wrapped again for the shape, written as `-1x1.mp4` or `-9x16.mp4` beside the wide one.

## Changing the video

| Ask | Command |
| --- | --- |
| Drop a part | `diffreel remove <video> c7` (later clips move up) |
| Longer or shorter | `diffreel trim <video> c7 4.5` |
| Move a clip | `diffreel move <video> c7 1:12 --lane code` |
| Cut in two | `diffreel split <video> c7 0:20` |
| New caption | `diffreel caption <video> 0:05 3 Tests pass again` |
| Change words | `diffreel text <video> c4 Fix the login bug` |
| Bring a moment in | `diffreel moments <session> --find login`, then `diffreel add <video> <moment id> [--at 0:30]` |
| Take a change back | `diffreel undo <video>` (the last change, by you, the person or the editor) |
| Put it back | `diffreel redo <video>` (until a new change is made) |

Times are seconds or minutes:seconds. Lanes: chat, code, terminal, browser, voice, captions. A command that cannot be done says why and changes nothing. Every change goes into one history beside the video, so when the person says "undo that" or "go back", use `undo`, as many times as they ask, and pass on what it undid.

## Footage

`diffreel footage add <video> <file> [--at <time>] [--from <time>] [--length <seconds>]` puts a video file of the person's own (a screen recording, a camera clip, a title card) on the footage lane, with its sound. `--from` and `--length` pick a part of the file; `trim` and `split` work on it like any clip and never run past the end of the file. Only add files the person names. If the file is missing or isn't a video, pass on the sentence.

## Rules

- Never write the .diffreel.json yourself. The commands keep times, captions and lanes in step.
- Captions are what a viewer reads: short, plain, in sentence case, about what happened ("Tests pass"), not the raw prompt. Rewrite draft captions with `text`.
- A session can be very large. Never read the .jsonl log directly: `diffreel moments` with `--kind` or `--find` gives a short list.
- Never let a secret through on your own judgement, and never print one's full value: the list shows only its start and end on purpose.
- Compactions lose nothing: the log keeps every line, and Diffreel reads the log, not the summaries.
