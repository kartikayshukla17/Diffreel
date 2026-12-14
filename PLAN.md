# Agent session replay player

Drop in a Claude Code or Codex transcript and it plays back like a video.

This is a design-engineering portfolio piece. It competes on craft, not novelty.

## What it does

- **Timeline:** scrub through the whole session.
- **Chapters:** each tool call is a point you can jump to.
- **File tree:** files light up as the agent touches them.
- **Diffs:** edits animate in as they happen.
- **Meter:** running token count and cost.
- **Agent thinking:** stop at any moment to see what the agent was thinking right then.

The interface also needs full keyboard control, virtualized lists for long sessions, and a well-designed empty state for the drop zone.

## Constraints

- **Browser only.** No server. Files are parsed locally and never uploaded: "your transcript never leaves the tab".
- **Secrets are stripped automatically.** Transcripts contain API keys, file paths and private code. Remove them before anything is shown or shared.
- **Real data only.** Screenshots and demos use real sessions, never made-up ones.

## Signature interactions

Polish these three hard rather than polishing everything:

1. A timeline scrubber that snaps to tool calls
2. A diff that types itself in when you scrub forward
3. A command palette for jumping to any file or step

## Visual direction

Lock these early:

- Type scale
- A dense, dark "console" theme, plus a light theme
- One accent colour, used for agent activity

Starting point: the light and dark designs in `~/Documents/portfolio-new` (`litemode.png`, `darkmode.png`).

## Deliverables

1. The replay player
2. A one-page landing site
3. A 30-second launch video
4. A case study, written during the build: decisions, rejected ideas, before and after

## Before building

- [ ] Search for existing transcript viewers, then pick a name
- [ ] Write the spec: scope, the three signature interactions, visual direction
