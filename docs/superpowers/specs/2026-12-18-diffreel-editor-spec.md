# Spec: Diffreel editor, first version

Draws on the design document `2026-12-18-diffreel-editor-design.md` and the code built on 2026-12-17. Terms follow the project's own words: **session** (an agent's log), **moment** (one thing that happened in it), **video** (the whole thing being made), **lane**, **clip**, **agent**, **export**.

## Problem Statement

I do hours of real work with an AI coding agent, and the only record is a log no one will read. When I want to show that work on LinkedIn or X, I have to screen-record, make title cards by hand and stitch it all together with ffmpeg. That takes longer than the post is worth, and the result still doesn't show what mattered: what I asked, what changed in the code, and the moment the tests went green.

Long sessions make it worse. My sessions run for days and get compacted many times. Code often changes through shell commands rather than edits. The logs hold keys, tokens, my email and my username, any of which could leak into a video I post.

## Solution

Diffreel turns a coding session into a short video I'd actually post, and lets my own agent edit it.

I run one command in the folder I worked in. Diffreel reads the whole session, compactions included, and makes a first cut with no model: each turn becomes a short scene with what I asked, the biggest code changes, the test that settled it and the commit, plus a caption. Then I ask my own Claude Code to change it ("drop the second scene", "make the tests clip longer", "rewrite the captions"), and it does so through Diffreel's command, which says in one sentence what changed. I open the editor in my browser to watch the video, drag and trim clips by hand, see each change the agent makes as it happens, and undo any of them.

Before export, Diffreel finds every secret, replaces it in the text and shows me the list. Then it renders an MP4 in 16:9, 1:1 or 9:16 on my own machine. Nothing is sent anywhere. It's free, MIT-licensed and installed with `npx diffreel`.

## User Stories

**Finding the session**

1. As a developer, I want to list the sessions from the folder I worked in, newest first, so that I can find the one I want without knowing where my agent keeps its logs.
2. As a developer, I want each listed session to show when it started, how big it is and my first prompt, so that I can tell sessions apart at a glance.
3. As a developer, I want to name a session by the first few characters of its id, so that I don't have to paste long ids or paths.
4. As a developer, I want a clear message when a short id matches more than one session, so that I know to give more of it.
5. As a developer, I want to use a session from another folder by giving its path, so that I can make a video of work done elsewhere.
6. As a developer, I want sessions from Claude Code, Codex and Gemini CLI to work the same way, so that the agent I happened to use doesn't matter.
7. As a developer, I want a plain message when a folder has no sessions, saying to run Diffreel from the folder I worked in, so that I'm not left guessing.

**Reading a long session**

8. As a developer, I want a session that was compacted many times to be read in full, so that the video can include work from before any compaction.
9. As a developer, I want to be told how many times a session was compacted and that nothing was lost, so that I trust the video covers everything.
10. As a developer, I want a 300 MB session read in seconds without using much memory, so that it works on an 8 GB laptop.
11. As a developer, I want only what I typed to count as my prompts, not the reminders and context my agent adds, so that captions and scenes use my own words.
12. As a developer, I want subagent work left out of the main story, so that the video follows the conversation I had.
13. As a developer, I want a line that was cut short by a crash to be skipped rather than stop the read, so that one bad line doesn't cost me the session.
14. As a developer, I want commands that only mention git inside a script not to count as commits, so that the story shows the commits I actually made.
15. As a developer, I want commit messages read however I wrote them (`-m`, a heredoc, `-F -`), so that commit clips say what the commit was.
16. As a developer, I want each test or command marked as passed or failed, so that the video can show a failure and then the fix.
17. As a developer, I want the same moment to keep the same id every time the session is read, so that I and my agent can refer to it reliably.
18. As a developer, I want several sessions joined into one video in time order, so that work spread across sessions after a `/clear` or a resume becomes one story.

**Code changes**

19. As a developer, I want edits recorded in the session to show as code changes, so that viewers see what changed.
20. As a developer, I want each commit's diff to come from git, matched by its message, so that changes made through shell commands still show up as code.
21. As a developer, I want to be told plainly when some work can't be shown, because it was changed through the shell and never committed, so that I know why a scene has no code.
22. As a developer, I want long diffs cut to the lines that matter, so that a code clip stays readable.

**The first cut**

23. As a developer, I want a first cut made from my session with one command, so that I start from a draft rather than an empty timeline.
24. As a developer, I want to set the length of the first cut, so that it fits the platform I'm posting to.
25. As a developer, I want the first cut to prefer a failure that was later fixed, so that the video has a story and not just a list.
26. As a developer, I want each scene captioned from what I asked, so that viewers know what each part is about.
27. As a developer, I want scenes to play in the order they happened, so that the story makes sense.
28. As a developer, I want the video file saved in my project's `videos/` folder with a readable name, and never overwritten by a later cut, so that I don't lose earlier versions.
29. As a developer, I want to name the video when I make it, so that the file and the editor show my title.

**Editing through the agent**

30. As a developer, I want my own Claude Code to edit the video by calling Diffreel's command, so that I can ask for changes in words without paying for another model.
31. As an agent, I want a skill that explains each command, so that I know how to make, read and change a video.
32. As an agent, I want to print the whole timeline with clip ids, times and lanes, so that I can decide what to change.
33. As an agent, I want to find moments in a session by kind or by words, so that I can bring in a moment the first cut left out.
34. As an agent, I want each command to print one sentence saying what changed, so that I can pass it on to the developer.
35. As an agent, I want a command that can't be done to say why and change nothing, so that I can correct myself without breaking the video.
36. As a developer, I want removing a clip to close the gap and shorten its caption, so that the video never has holes.
37. As a developer, I want making a clip longer or shorter to move the later clips with it, so that timing stays in step.
38. As a developer, I want to move a clip to another time or lane, and be refused if it would overlap another clip, so that clips never pile up.
39. As a developer, I want to split a clip in two, so that I can cut part of it.
40. As a developer, I want to add, reword and remove captions, so that viewers read plain sentences rather than my raw prompts.
41. As a developer, I want to bring any moment from the session into the video, at the end or at a time I choose, so that nothing in the session is out of reach.
42. As a developer, I want every change, by me or the agent, to be undoable and redoable from both the command line and the editor, so that no edit is a risk.

**The editor**

43. As a developer, I want one command to open the video in my browser, so that I can watch and adjust it.
44. As a developer, I want the editor to update while my agent changes the file, so that I see each change as it happens.
45. As a developer, I want a panel listing each change the agent made, with undo, so that I can review its work.
46. As a developer, I want the player to show exactly the frames the export will produce, so that there are no surprises in the file I post.
47. As a developer, I want to drag, trim and split clips on the timeline, with the same rules as the command line, so that a change by hand and by the agent are the same change.
48. As a developer, I want to select a clip and see its details in the panel, so that I can check what it shows.
49. As a developer, I want Space to play and pause and the arrow keys to move the playhead, so that I can work from the keyboard.
50. As a developer, I want the editor's server to stop when I close the editor and to use little memory, so that it never slows my laptop.
51. As a developer, I want my edits saved as I make them, so that closing the tab never loses work.

**What viewers see**

52. As a viewer, I want one thing to fill the frame at a time (the ask, the code change, the test run), so that I can read it on my phone.
53. As a viewer, I want captions at the foot of every scene, so that I can follow without sound.
54. As a viewer, I want code changes shown as removed and added lines, so that I can see what changed at a glance.
55. As a viewer, I want a failed test followed by a passing one to read clearly, with words or icons and not colour alone, so that the fix lands.

**Footage**

56. As a developer, I want to add my own video files (screen recordings, camera clips, title cards) on a footage lane, by dragging them in or with a command, so that a video can mix the session with real footage.
57. As a developer, I want to trim a footage clip and keep its sound, so that I use only the part I need.

**Secrets**

58. As a developer, I want keys, tokens, `.env` values, long random strings, emails and my home folder path found before export, so that nothing private leaks into a video.
59. As a developer, I want each secret replaced with dots in the text itself, not blurred, so that it can't be recovered from the video.
60. As a developer, I want a list of every catch with a count, and the choice to let one through on purpose, so that I stay in control.
61. As a developer, I want export to wait until I've seen that list, so that I can't skip the check by accident.

**Export**

62. As a developer, I want to export an H.264 MP4 at 30 fps rendered on my machine, so that I can post it anywhere.
63. As a developer, I want to choose 16:9, 1:1 or 9:16 from the same timeline, with code wrapped again for each shape rather than shrunk, so that one edit serves every platform.
64. As a developer, I want a "Made with Diffreel" end card that I can turn off, so that I decide whether to credit the tool.
65. As a developer, I want to see progress during export and get the file's path at the end, so that I know when it's done and where it is.

**Install, privacy and trust**

66. As a developer, I want to install with `npx diffreel`, with ffmpeg included, so that there's nothing else to set up.
67. As a developer, I want it to run on macOS and Linux, so that it works on my laptop and in CI.
68. As a developer, I want Diffreel to make no network calls at all, so that my sessions and videos never leave my computer.
69. As a developer, I want the code to be MIT open source, so that I can read what a tool reading my logs does.
70. As a visitor to the landing page, I want agents that aren't supported yet marked "soon", so that I'm not misled.
71. As a visitor before release, I want to join a waitlist that actually saves my details, so that I hear when Diffreel is out.

## Implementation Decisions

- **The name stays Diffreel.** The command is `diffreel`, and video files end in `.diffreel.json` with format id `diffreel/1`. The npm name `diffreel` is taken by another tool, so the published package needs a scope or another name, settled before publishing.
- **One video file is the whole interface.** It lists the sessions used, only the moments its clips use (so it stands alone), and the clips. A clip has an id, a lane, a start and a length in seconds, and shows a moment, words (captions) or a footage file with its in-point. Lanes: chat, code, terminal, browser, voice, captions, footage.
- **One core module**, with no dependence on the command line or the editor, owns:
  - Reading sessions into moments, one reader per agent (Claude Code, Codex, Gemini CLI) behind one interface: given a session, return its moments in order.
  - The first cut.
  - The edit functions: remove, trim, move, split, caption, text, add moment, add footage, undo, redo. Each takes a video and returns a new video and one sentence, and never changes its input. Removing or trimming closes the gap and resizes the caption over it, and overlaps on a lane are refused.
  - Hiding secrets.
  - Code changes from git.
  - Turning a video into a HyperFrames composition for one shape.
- **Moments.** Kinds: ask, reply, edit, command, test, commit, web, compact. A moment has a stable id taken from its log entry or tool call, the session id, a time, a title, and optionally a detail, the command run, pass or fail, and the code change (file, removed lines, added lines). Reading skips log lines that aren't messages without parsing them, skips subagent lines and compaction summaries, and keeps compaction boundaries as markers. Commands are classified with the text they feed in through heredocs removed. Each moment also records its working folder, so commits can be found in the right repo.
- **The first cut is chosen by scoring, with no model.** Turns start at each ask. A turn keeps its ask, its two biggest code changes in different files, its last test, an earlier failed test if a later one passed, and its last commit. The best-scoring turns that fit the length are kept and played in order, each with a caption from its ask.
- **Undo.** One history file sits beside each video. Every change appends to it, and undo and redo step through it from the command line or the editor.
- **The command line** is a thin layer over the core. Commands: sessions, moments, new, show, remove, trim, move, split, caption, text, add, footage add, undo, redo, open, export. It writes the video file in one step (write, then rename), so the editor never reads half of it. Errors go to stderr with a way forward and exit code 1.
- **The skill** teaches the agent the loop (list, make, show, change, show) and its rules: never write the file by hand, captions are short and plain, never read a raw log directly.
- **The editor** is a page served by a local server that `open` starts. It runs on a built server, never a development server, and stops when the page closes. The server reads and writes the video through the core, watches the file, and tells the page when it changed (for example with server-sent events). The page has the player, the timeline and the change panel, and follows the editor rules and tokens in the design rules. There's no agent box.
- **Frames.** When clips on different lanes overlap, the one that started last fills the frame, and captions sit on top. Each shape (16:9, 1:1, 9:16) is a layout rule, and code is wrapped again for each.
- **Rendering.** HyperFrames (Apache-2.0) renders in headless Chrome and encodes with ffmpeg, which ships with the package. The editor's player plays the same composition the export renders. The end card ("Made with Diffreel" and the site address) lasts 2 seconds, is added at export, shows at the end of the player and can be turned off.
- **Secrets.** Detection covers known token formats, `.env` and `export` values, long random-looking strings, emails and the home folder path. Matches are replaced with `••••` in the text that frames are drawn from. The video file records the catches and which ones were let through. Export refuses to run until the catches have been seen.
- **No network.** The core, the command line and the editor make no network calls.
- **Landing page.** The waitlist moves to a hosted database (Turso through the existing Drizzle setup). The "Works with" line marks Cursor, Devin and Kiro as "soon". At release the main button becomes "Install Diffreel" with the `npx` command.

## Testing Decisions

- **What makes a good test here:** a test gives the code what a user or agent would (a session log, a video file, a command) and checks what comes out: the moments, the clips and their times, the sentence printed, the file written, the rendered MP4. It never checks how the code is arranged inside. Sessions in tests are small example logs written the way each agent writes them, including the awkward real cases found so far: added reminders, compactions, subagent lines, a line cut short, heredoc commits, and scripts that only mention git.
- **Main test point: the core module.** Reading each agent's sessions, the first cut, every edit function, undo and redo, hiding secrets, code changes from git (against a temporary git repo), and building the composition. Most tests live here.
- **Second test point: the `diffreel` command.** A few end-to-end tests run real commands against an example session in a temporary folder and check the printed sentence and the saved file. They show that the command, the skill's instructions and the core agree.
- **Third test point: export.** One smoke test renders a 3-second example video to MP4 and checks its length, size and a frame at a known time. It needs Chrome and ffmpeg, so it's the only test of its kind.
- **The editor screen** has no tests of its own. Its server is a thin layer over the core, so the core tests cover its logic, and the screen itself gets checked in a browser.
- **Existing tests to build on:** the core's tests use Node's built-in test runner with no extra packages, write example logs to a temporary folder, and check moments, clip times, captions, the sentence each edit returns, and that the input video is untouched. New readers and edit functions follow the same pattern.

## Out of Scope

- Generated footage, voice or music, and any credits.
- Voiceover, including recording your own voice (comes next).
- An agent box inside the editor, and anything that runs a model for the developer.
- Cursor, Kiro, Copilot and Devin sessions (they follow, in that order). Windsurf, whose history is encrypted.
- Windows.
- Accounts, payments, hosting and share links.
- Buying the domain.

## Further Notes

- **Already built under the old name, with 10 tests passing:** reading Claude Code sessions, the first cut, the edit functions, the command line (sessions, moments, new, show, remove, trim, move, split, caption, text, add) and the skill. It read a 299 MB session compacted 15 times in under a second and found its six real commits by their messages.
- **Order of work:** export, then code from git, the editor, hiding secrets, footage, the 1:1 and 9:16 shapes, Codex and Gemini CLI, and publishing to npm. The waitlist database can be done any time before the posts go out.
- **Testing Gemini CLI:** the owner doesn't use it, so its reader is tested only on example logs written for the tests.
- **npm name:** `diffreel` is taken by an overlapping tool; the package name is still open. The name stays Diffreel: a rename to Reelcode was agreed and built on 2026-12-18, then turned back by the owner the same day.
- **The "done" bar:** the owner's next LinkedIn or X video is made in Diffreel.
