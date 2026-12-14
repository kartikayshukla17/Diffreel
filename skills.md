---
name: diffreel-design
description: Diffreel's design rules and tokens. Read before building, changing or reviewing any screen in this project - the landing page, the editor, buttons, colour, spacing, layout, mobile, copy or navigation. Add to it whenever a design decision is made.
---

# Diffreel design rules

Diffreel is a video editor for AI coding sessions. It has two surfaces:

- **Site:** the landing page. Dark by default, with a theme button, spacious, one idea per screen. Styles in `public/assets/`.
- **Editor:** the app. Dark, dense, quiet, so the video is the brightest thing on screen. Tokens in `app/app.css`.

A rule applies to both unless it says "Site" or "Editor".

## Keeping this file current

- Add a rule when a decision is made, in the section it belongs to. Change the old rule; don't add a second one that disagrees.
- Write rules someone can check by looking: a number, a name or a yes/no.
- Add one dated line to [Decisions](#decisions) saying what changed and why.
- Token values live in `app/app.css`. If a token changes there, update its row here in the same change.

## Design tokens

### Three colours

Every screen is made of three colours, close to 60-30-10:

| Share | Colour | Where |
| --- | --- | --- |
| 60 | **Ground** | The page |
| 30 | **Ink** | Text, surfaces, lines, and the main button in Ink |
| 10 | **Tint** | One hue: the main button (not in Ink), the soft grounds behind product pictures, and what the product made |

- **Never add a fourth hue.** A new colour is a new mix of the three, written with `color-mix()` next to the others. This goes for red, green and amber too.
- More ink over ground makes a surface, a line or quieter text. More tint over ground makes a wash. Tint over ink makes a lighter or deeper step.
- Meaning never rests on colour. Added lines have `+` and the tint. Removed lines have `-` and go grey. A pass has a tick or a word in the tint. A failure has a word in quiet ink. An error is full ink with a heavy border, an icon and words.
- Photos are grey with the tint laid over them. Window buttons are grey. Logos are one colour.
- An effect from a library uses our tint. If it adds hues of its own, switch those layers off.
- Keep a blue tint at an OKLCH hue of 260 or less. Above that its pale steps turn lavender.
- Measured on the whole page at 1280 wide, ground / ink / tint: Ink 54 / 37 / 9, Sky 54 / 35 / 12, Lagoon 54 / 35 / 11. Light Honey is the warmest, at 52 / 26 / 22, because its greys are warm too.

Components use the names below, never a hex value and never `--ground`, `--ink` or `--tint` themselves. Tailwind's own colours, text sizes, radii and shadows are switched off, so `bg-blue-600` or `text-sm` does nothing. If a job has no token, add one named for the job, not for how it looks.

### Editor colour

The three are Ink's dark ones: ground `#0c0c0c`, ink `#f3f3f1`, tint `#5a97ff`. A number is the share of ink, or of tint, over the ground.

| Class | Made from | Use it for |
| --- | --- | --- |
| `bg-screen` | ground | Behind the video and behind code |
| `bg-surface` | ink 6 | Every panel |
| `bg-raised` | ink 11 | Controls, the selected row, menus |
| `bg-raised-hover` / `bg-raised-active` | ink 25 / 17 | Those controls on hover / while pressed |
| `bg-action` / `bg-action-hover` | ink / ink 84 | The one main button, with `text-inverse` |
| `bg-danger` | ink | The confirm button of a destructive action, with `text-inverse`. Its label names what is lost |
| `bg-added` / `bg-removed` | tint 18 / ink 11 | Code lines in a diff |
| `bg-scrim` | black at 60% | Behind a dialog |
| `text-primary` | ink | Main text |
| `text-secondary` | ink 84 | Supporting text |
| `text-muted` | ink 67 | Labels and times |
| `text-disabled` | ink 48 | Disabled controls only |
| `text-inverse` | ground | Text on `action` and `danger` |
| `text-success` / `text-danger` | tint / ink | A pass / a failure, always with a word or icon |
| `border-separator` | ink 17 | Lines between areas |
| `border-edge` | ink 25 | The outline of a floating panel |
| `border-control` | ink 48 | Inputs and anything whose edge is the only sign of it |
| `border-danger` | ink | An input with an error |
| `outline-focus` | tint | Keyboard focus |
| `*-now` | ink | The playhead and the selected item, nothing else |

The timeline has no colour code. Every clip is `bg-clip`, or `bg-clip-playing` while it plays, and only the voice takes the tint (`wave`, `wave-playing`). See [The timeline](#the-timeline). The `--l-*` colours in `theme.css` are for pictures of the raw session, the strip and the cut, and never for clips.

Measured contrast in the product pictures, the lowest of the eight themes (WCAG asks for 4.5:1 for text):

| Pair | Ratio |
| --- | --- |
| muted on a panel / on a raised control | 6.5 / 5.9 |
| tint on a panel | 6.2 |
| a clip's name or caption, at rest / playing | 5.9 / 9.7 |
| a removed line or "Failed" | above 4.5. Use `--d-gone` there, muted is too faint |

- Muted text on a hovered row changes to `text-secondary`.
- A selected clip's bright outline sits outside the clip with a 2px gap, so it is seen against `surface`.
- Measure every new pair before using it, against the background it really sits on.

### Site colour

Defined in `public/assets/product/theme.css`: first the three colours of each palette, for light and for dark, then one shared block that mixes everything else. The theme button sets `data-mode` and `data-palette` on `<html>` (`app/landing/theme.ts`) and saves the choice. A new visitor gets Ink in dark mode (`DEFAULT_THEME`).

| Palette | Ground, light / dark | Ink, light / dark | Tint, light / dark |
| --- | --- | --- | --- |
| Ink | `#ffffff` / `#0c0c0c` | `#111111` / `#f3f3f1` | `#0b57d0` / `#5a97ff` |
| Sky | `#ffffff` / `#0b0c0e` | `#111111` / `#f1f2f4` | `#0b57d0` / `#5a97ff` |
| Lagoon | `#ffffff` / `#090d0e` | `#0e1718` / `#eef4f4` | `#0a6b78` / `#4cc4d2` |
| Honey | `#fffdf8` / `#0e0c09` | `#1b160e` / `#f6f2ea` | `#f6b333` / `#f6b333` |

Ink and Sky share a blue. In Ink the button and links are ink and the washes are fainter. In Sky they are blue.

- A new palette is three colours for light and three for dark, how strong its wash is, and which of them the button takes. Nothing else.
- Never write `@media (prefers-color-scheme)` for a colour. It ignores the theme button. Use a token, or `light-dark()`.
- Links and focus rings use `--p-accent`, never `--p-action`: Honey's button colour is too pale for them on paper.
- Product pictures are dark in both modes and use `--d-*`. Parts of one that lie on the page itself, such as the cut strip, use the page's three (see the lanes in `theme.css`).
- Canvas effects cannot read tokens. Give them `useTheme()`, or set a token as the canvas's CSS `color` and read that, as `hero-pixels.tsx` does. The voice glow keeps a copy of the tints in `voice-tile.tsx`, so change both.

| Token | Use it for |
| --- | --- |
| `--p-bg`, `--p-surface` | Page, and the panels on it |
| `--p-ink`, `--p-muted` | Text, supporting text |
| `--p-action`, `--p-action-ink` | Main button, and the words on it |
| `--p-tint` | The palette's one hue |
| `--p-inv-bg` | The one contrasting section |
| `--ground-bg`, `--ground-muted`, `--ground-accent` | The soft ground behind product pictures, muted text on it, and the pixels |
| `--wash-from`, `--wash-cool` | The hero above the first ridge, and under both ridges |

Lowest contrast measured across all eight themes: muted text 6.1:1 on the page, 5.5:1 on a surface and 5.0:1 on a wash. `--ground-muted` is 7.1:1 on its ground. Button words are 6.3:1.

**The gradient.** Only the hero and the footer have one, so the page ends where it began. Two ridges, from a hand sketch, split it into bands of one hue: plain page colour, then the wash, fading out, then the wash again. A ridge is a long rolling wave with no short bumps or flat ends. The shapes are in `app/landing/hero-ridges.tsx`. The ridges have no outline, because a line behind text reads as an underline. They lean towards the mouse and settle back. They never move on their own, on touch or under reduced motion. If you change a wash colour, keep `--p-muted` at 4.5:1 or more on it. The footer takes the same wash, plain behind its words and tinted at the foot.

**The pixels.** One even grid: 6px squares with a 2px gap, all the same size (`app/landing/pixels.ts` and `pixels.css`, shared by every field). Strength is shown by opacity only, with a fine irregular grain, so a field fades out and never ends on a line. Never an ordered dither: it repeats and clots into checkerboards. Squares never touch. In the hero, both ridges break up along their crests, and more rise from the foot of the hero (`app/landing/hero-pixels.tsx`). One colour, `--ground-accent`. They go round every line of words, coming back gently over 64px, and never sit behind text. A slow light travels along them, the hero's pause button stops it, and they light up under the mouse. Under reduced motion they stand still. Only the hero, the footer and the waitlist's answer have them.

**The footer.** Words and links on top, the name as the floor of the page (`app/landing/footer-floor.tsx`), from edge to edge of the column. The letters are solid ink and sink into the ground at the foot. The hero's pixels lie behind them in `--ground-accent` and stop at the edge of every letter, so they read as one field with the name in front, never as patches inside it (half-size squares on a phone). They rise once, in 1.1 s, then only the pointer lights them, so there is no pause button. The letters are half sunk in the ground, and they answer the pointer: those near it rise by up to 7% of the type size on a spring, a press pushes one down, and letting go (or a tap) sends a wave through the letters and the squares. One small wave runs through on first sight, to show that it can. The fade belongs to the ground and stays still, so a rising letter gets more solid. The name is decoration: it does nothing else, holds no link, and stands still under reduced motion. The whole footer fits on one screen: short windows close the gaps first, then the name gets smaller. If it still does not fit, the footer grows and scrolls. It never cuts the name off. Never put pixels inside letters: a checkerboard of two strong colours flickers and is hard to read. No button here: the header keeps the waitlist one in view.

### Type

Two fonts, never a third. Instrument Sans for everything, Geist Mono only for real code and terminal text. Times, sizes, counts and rulers are Instrument Sans with `tabular-nums`.

| Editor class | Size / line | Use it for |
| --- | --- | --- |
| `text-time` | 11 / 16 | Timeline times only, with `tabular-nums` |
| `text-label` | 12 / 16 | Lane names, field labels, counts |
| `text-ui` | 13 / 18 | The default in the editor |
| `text-body` | 16 / 24 | Reading text, and inputs on touch screens (smaller makes iOS zoom in) |
| `text-title` | 20 / 28 | Dialog and empty-state titles |

Site: `--t-h1` 38 to 72, `--t-h2` 30 to 48, `--t-h3` 24 to 28, `--t-lead` 18 to 20, `--t-body` 16, `--t-small` 14. Weights are 400 and 500. Emphasis comes from size and colour, not bold.

- Headings use `text-wrap: balance`, paragraphs use `text-wrap: pretty`, so no word is left alone on a line.
- Keep a number and its unit together with a non-breaking space: "18 s", "2 h 14 min".
- Times and counts that change use `tabular-nums`.

### Shape, depth and motion

| Token | Value | Use it for |
| --- | --- | --- |
| `rounded-clip` | 4px | Timeline clips |
| `rounded-control` | 8px | Buttons, list rows |
| `rounded-field` | 8px | Inputs |
| `rounded-panel` | 12px | Dialogs, menus, floating panels |
| `shadow-float` | | Dialogs and menus only, together with `border-edge` |
| `ease-ui` | | Interface movement, 150 to 200ms |

- A rounded box inside a rounded box: outer radius = inner radius + the gap between them.
- Docked panels have no shadow. A `border-separator` line divides them.
- Never animate the playhead or a dragged clip with easing. They follow the pointer and the clock exactly.
- With `prefers-reduced-motion`, nothing moves except the video the person plays.
- A long animation uses the browser's own animations on `transform` and `opacity`. Never write styles to many elements on every frame.
- A number that changes while something moves is written into the text that is already there (`firstChild.data = "0:12"`). `textContent` swaps the text out, and the browser then restyles the whole page.
- Check a long animation with the processor slowed 4 times. No frame should take more than 25ms.

### Editor frame

`h-topbar` 48, `w-library` 264, `w-agent` 344, `h-controls` 48, `h-timeline` 260, `h-ruler` 24, `h-lane-video` 96, `h-lane-voice` 48, `h-lane-captions` 32. All other spacing uses Tailwind's 4px steps.

## Component sources

Look here before building an effect or a component from nothing:

- **[Libraries.dev](https://github.com/kartikayshukla17/Libraries.dev/tree/main)**: our first stop for React effects. Use it again and again.

| Package | Use it for |
| --- | --- |
| `border-beam` (installed) | Light that travels round a card, button or input. On buttons use `ButtonBeam` (`app/landing/button-beam.tsx`). Its colour looks are all switched off: it draws one line in the palette's own colour. On a filled button use `<ButtonBeam outside />`. It ignores reduced motion, so `buttons.css` hides it there |
| `thinking-orbs` (installed) | An agent that is working |
| `bot-avatars` | A face for an agent |
| `liquid-gooey` | Shapes that merge and split |
| `voice-glow` (installed) | Voice input and voiceover. Goes behind a microphone and a wave, never on its own |
| `metal-fx` | Metal on buttons, icons, text |
| `img-fx` | A loader that turns into the image (needs `three`) |

  It has no card package. Its cards are page styles in `sites/home` (`how-to-use.html`, `public/assets/site.css`, also MIT): copy the design into our tokens, as `steps.css` does.

  Install one with `npm install <package>`. They are MIT. The models and their kits (Magnetic UI, Voice position, Mood recognition) are not: they need a paid plan in a commercial product. Give an effect our tokens, use one per tile and two per section at most, and check it under reduced motion. Inside a stage, pass `theme={useTheme().shown}`, because `auto` reads the stage's theme and not the page's. Give `voice-glow` our own colours: its stock ones have a lilac rim.
- **[Pikaicons](https://pikaicons.com/free-icons)**: every icon on the page. `<PikaIcon icon={SunIcon} size={20} />` from `@pikaicons/react`, icons from `@pikaicons/core-free` (MIT, 221 free). Outline by default, `Solid` for play, pause and locks inside product pictures. Never mix in a second set or draw one by hand. Real product logos are the exception.
- **stageshow**, in `app/stageshow/`: product demos, windows and phones.

## Visual hierarchy

- Every screen has one thing seen first. Blur your eyes: if two things compete, quieten one.
- **Site order:** heading, then the product picture, then the main button, then supporting text.
- **Editor order:** video, then timeline and playhead, then the agent, then the library, then the top bar.
- Use size first, then position, then colour. Never use all three on the same element.
- Three levels of text on a screen at most: primary, secondary, muted.
- Filled colour marks the main action. In a product picture the tint marks what was made or added, and the brightest ink marks "now".
- The product picture shows a real moment from a session: real code, a real test run. No decorative dashboards.
- A product demo tells one story: one request, one visible change, one result. In the hero, "Shorten the test run" makes a clip shorter and the tests pass.
- The video, the playing clip and the caption always show the same moment.
- "Works with" in the hero stands still and only the agent beside it changes, every 2.2 s. Under reduced motion all five show at once.
- The hero's editor sits on a Mac desktop: a landscape photo, a menu bar, and the window in front with the sun just above it. The photo is `public/assets/img/desktop-*.webp`, CC BY 2.0, and its credit stays in the footer. White text on the menu bar is at least 4.5:1 over the brightest part of the sky. Never use Apple's own wallpapers or logo. Only the hero has a desktop.
- One pause button, in that menu bar, stops everything in the hero that moves by itself.
- A demo that moves for more than 5 seconds has a pause button, loops with a visible cause (undo), and shows its finished frame under reduced motion.

## Above the fold

Site, at 1440x900, 1024x768, 820x1180 and 390x844:

- The first screen shows what it is, who it is for, the product itself, one hard fact and the main button, with no scrolling.
- The heading names the product type and the audience in eight words or fewer: "Video editor for AI coding sessions".
- The lead is one sentence. It says what goes in and what comes out.
- The hero fills the first screen exactly from 1024 wide. Below that it stacks and may run longer. No heading from the next section shows.
- The words are centred in their own column, never left at the top with empty space under them. The product takes about two thirds of the width and runs off the foot of the screen. Nothing readable is cut.
- The product's desktop starts 32px under the header from 1024 wide (up to 1040px tall). When the window cannot get wider, the photo shows more sky and water above it. The upper ridge and its pixels reach up to the header, so the top of the hero is never a plain band.
- No carousel, autoplaying sound, pop-up or cookie wall over the hero.
- The heading and button are readable before any script or picture has loaded.

Editor, at 1440x900: the video, playback controls, all three lanes and the Export button are visible without scrolling. Only the library, the agent's messages and the timeline scroll, each inside its own area.

## CTA

- One main action per view. Site: **Join the waitlist**. Editor: **Export**.
- Only the main action is filled. On the site it is the palette's tint, or ink in Ink. In the editor it is light with dark text.
- The header may repeat the hero's main action with the same words and the same destination. Never two different filled buttons on one screen.
- One secondary action at most beside it, unfilled, for people who are not ready: "Try the editor".
- A label is a verb and an object, in sentence case, the same everywhere: "Join the waitlist", never also "Sign up" or "Get early access".
- Buttons are at least 44px tall on the site and on touch, and 28px in the editor with a mouse. A 28px button gets a larger invisible click area.
- Say what happens next, close to the button. After a click, show progress if it takes over 300ms, then the result in words.
- Ask only for what is needed. Name and email are required; everything else is marked optional or has a default.
- **The waitlist form** (`app/landing/waitlist-form.tsx`) is the model for every form. Never pre-select an answer: people skip it and we count it as theirs. Offer a short list of choices as buttons, not a menu, and let people pick more than one when that is the truth. An optional field starts one line tall, so it never outweighs the required ones.
- Field edges use `--p-control`, at least 3.5:1 on the panel and on the field. The field someone is in has a ring with a gap round it. A field to fix has a 2px edge, an icon and words. The two must never look alike.
- While a form sends, the button keeps focus and its beam runs round it. After 300ms its words change to "Joining…". If it fails, every answer stays.
- The answer takes the form's place, says what happens next and to which address, and offers one thing to do now and a way to correct a wrong address.
- Never disable the main button to signal a missing field. Let people press it, then show what to fix beside the field.
- Every button has hover, pressed, focus, loading and disabled states.
- **Site buttons** have 14px corners and are raised off the page. All of it is in `public/assets/product/buttons.css`, so a new `.btn` gets it for free.
  - Filled: flat token colour, a light top edge, a shaded foot, and a glow in its own colour. On hover it rises, the glow gathers under the pointer, and a faint beam lights a 1px line 3px outside its edge. The line is one colour from the palette at 55% strength. It must stay quieter than the words: if you notice it before the label, turn it down.
  - Unfilled, theme and menu buttons: a raised face with a soft shadow. On hover a light follows the pointer across the face, and a beam lights the edge of "Try the editor".
  - The beam follows the pointer. It starts on the side the pointer came from, and drifts on slowly (8 s a round) when the pointer rests. A finger gets it while pressing. At rest no button has one, and keyboard focus on a filled button shows only the focus ring.
  - Pressed: it sinks 1px, shrinks to 0.97, and its shadow goes inside.
  - The beam also means "working": it runs round "Make video" while the video is being cut.
  - Pause buttons stay flat: they are quiet controls, with a round grey ground on hover.
  - On a phone the second button in a row is a text link, with no body, shadow or beam.
- Buttons inside product pictures are 8px or 10px, with the same light edge and a smaller glow.

## Responsive

- Check 320, 390, 768, 820, 1024, 1280 and 1440. Nothing scrolls sideways or overlaps at any of them, or at 200% zoom.
- Change the layout where it stops fitting, not at a device's name. Inside components, use container queries.
- **Site on a phone:** one column, words before picture, full-width buttons inside the margins, full-screen menu.
- Product pictures get simpler on a phone: fewer lines and lanes at a readable size, never a shrunken desktop screenshot.
- **Editor, as space shrinks:** under 1280 the library folds to a button. Under 1024 the agent does too. Under 640 the timeline keeps the video and voice lanes, without names or captions. The video and play button are never hidden.
- Touch targets are 44px with at least 8px between them. Nothing depends on hover.
- Dragging always has another way: arrow keys on the playhead, and buttons or fields for trimming.
- Full-height areas use `100dvh` or `svh`, never `100vh`. On the site a section is at least one screen (`min-height: 100svh`) and never locked to it, so a short window makes it longer instead of running it over the next one. Check 1440x700 as well as 1440x900. Boxes with text use a minimum height, never a fixed one.

## Whitespace

- Space groups things first. Use a background second and a line last.
- The gap between groups is at least twice the gap inside a group.
- **Site:** 120px above and 72px below each section on desktop, 96 and 48 on a phone. 48px from heading to content (32 on a phone). Side margins are 80, 48 and 24. One idea per screen.
- **Editor:** dense on purpose. 4 or 8 inside a control, 12 around a panel's content, 16 or 24 between groups.
- The video keeps at least 16px of empty space on every side, in every layout.
- If a screen feels crowded, remove something before making it smaller.
- Text blocks are 65 characters wide at most.

## Bento grids

The features section is the model: `app/landing/features.tsx`, with one file per tile in `app/landing/bento/`.

- One claim per tile, and a different kind of picture in each. Only one tile shows an app window at full size. The small windows in the video sizes are the video's own picture.
- One tile leads. It is wider, has the only tinted ground and the larger heading.
- Copy sits above the picture: a short heading that starts with a verb, then one line of text.
- Rows change their split (4+2, 2+4, 3+3), so the columns never line up into a table. Tablets use 6, 3+3, 6, 3+3. Phones use one column.
- Build tiles with `Tile` and `Picture`. A picture is drawn at the size of its slot and never scaled.
- A picture plays once when half of it is on screen, then rests on its result. The exceptions are the cuts, the voiceover and the video sizes: they loop, their effect never freezes, and each has a `PauseButton`. A frozen effect looks broken.
- A state is never shown by movement alone. The microphone is outlined with a line through it when off, and filled when on.
- The voice is a wave that starts at the microphone and moves outward. It is ours (`voice-wave.tsx`), takes the page's ink, and goes quiet when the microphone does. The glow behind it follows the same level, stays behind the microphone and the words, and fades right out when the microphone is off.
- The three video sizes play the same moment at once, from one timeline under them. Code is broken again for each shape, never shrunk.
- Under reduced motion a tile shows its result from the start. An effect that draws nothing there needs a still stand-in.

## Step cards

`app/landing/steps.tsx` and `steps.css`. This is the "How to use" card from Libraries.dev (`sites/home/how-to-use.html`, MIT), in our tokens. Use it for any numbered steps.

- One surface per card, the bento tile's: same ground, radius, inset and type. Never a window in a panel under loose text.
- In order: the number, the heading, one or two lines of text, the picture.
- The number is the only tint on the card: a 22px disc with a 5px ring of itself at 20%.
- The picture is part of the card. It starts on a line, takes the full width, fades out at the foot and follows light and dark. It has no window of its own.
- The thing that matters sits in the top half of the picture, above the fade.
- A chosen row has a lighter ground, never a line down its side. The cards are not links, so they do not lift.
- Three across from 1024px, two and one wide below that, one on a phone.
- The pictures play once, 1 then 2 then 3, and rest on the result (`steps-run.ts`, times in `steps.css`): a session is picked, the chat answers, "Export MP4" becomes "Saved". Under 5 seconds in all, so there is no pause button. A longer run needs one.
- The page is served with every picture finished. The script sets them back only when they are off screen and motion is allowed, and no card is ever empty while it waits. Nothing but these three things moves: no fading cards, pulsing numbers or lift.

## The timeline

`app/landing/timeline.tsx`, shared by the hero and the live editor demo. The five scenes it shows are in `app/landing/scenes.tsx`, once, and the editor's screen plays the same ones.

- Three lanes: video, voice, captions. Chat, code, terminal and browser never play at the same time, so they share the video lane.
- One part for everything: the clip. Same fill, same 4px corners, 2px between neighbours. No coloured edges, no fill per type.
- A clip shows what it holds: the video's own frames, the sound, or the caption's words. Never grey bars or a drawn stand-in.
- The video lane is the tallest, about half the timeline. Space parts the lanes. No lines between them and no ticks on the ruler.
- The playing clip is one step lighter with its words in full ink. The playhead is the only bright line.
- A clip's name is the file or view on the screen at that time. Check it by dragging through the whole video.
- On a phone it is frames and voice only. Text that would be cut to three letters is left out.

## The session picture

`app/landing/statement.tsx`, under "Turn AI coding sessions into videos, fast". It answers one question: how does a session become a video, and how much work is it?

- It is a story with a cause: a raw session, one press of "Make video", the cut, then the video plays. Never open on the finished result alone.
- The length counts up as scenes are found, so the video is seen being made. The cut takes about 3.4 seconds here.
- Say "fast" and show it, but give no time for a real cut until we have measured one.
- "Make video" is a real button. It starts the story again and is not the filled button, which stays "Join the waitlist".
- The strip is the whole session and is drawn to scale: 1:32 of 2 h 14 min is 1.1% of it, so the kept moments are thin lines. Never widen them to look better. The beams do that job.
- Each kept moment opens through a beam into the frame it becomes. The frames use the same five scenes and times as the editor demo (0:00, 0:12, 0:36, 0:52, 1:10). Change one and change the other.
- It runs across from 1100px of room, and down the page below that.
- The heading is two balanced lines on a desktop, three on a phone. It enters once, word by word, on its own clock. Never tie text to the scrollbar: it jumps with every step of a mouse wheel.
- The story runs on one clock (`createStory` in `app/landing/story.ts`) and moves only `transform` and `opacity`. React knows which part of the story is showing, never the frame.
- While cutting, the playhead never runs ahead of what it finds. It hurries through the waiting and nearly stops on each kept moment until that beam has landed and its frame is open (within 2% of the strip). Its pace and the beams' start times come from one table (`READ` and `FOUND`), so change them there and never one alone.
- One playhead at a time: it reads the strip while cutting, then crosses the frames while playing. No second marker following it.
- At the end everything fades out together, then the story starts again.

## UX and user journey

| Step | What the person wants to know | What we show |
| --- | --- | --- |
| Land | What is this? Is it for me? | The hero, with the product in it |
| Try | Does it really do that? | The live editor demo, with no sign-up |
| Decide | What's the catch? | Three steps, then honest answers in the questions |
| Join | What happens next? | A short form and a clear confirmation |
| Open a session | Will it understand my file? | One drop area that names the supported agents |
| First cut | Is this any good? | A finished draft that plays straight away, never an empty timeline |
| Change it | How do I fix this bit? | Ask the agent, or drag the clip. Both change the same timeline |
| Export | Can I post it? | Size choices with previews, progress, then the file |

- The first useful result comes before any setting, account or tour.
- Anything the agent can do, a person can do by hand, and the other way round.
- The agent says what it changed and highlights it. Every change, by either side, can be undone.
- Prefer undo to "Are you sure?". Confirm only what cannot be undone.
- Work saves itself. Closing the tab never loses an edit.
- Hidden keys and tokens stay hidden until someone chooses to show each one. Say how many were found before export.
- Every screen has designed empty, loading, error and narrow states. An error says what happened and what to do next.
- Everything works from the keyboard. Space plays and pauses, arrows move the playhead, and focus is always visible.
- No fake urgency, no invented numbers, customers or reviews, and no feature shown as ready before it is.

## Brand consistency

- The name is **Diffreel**, one capital. The mark is the dots. (It is a working name.)
- Voice: plain, short, specific. Say what it does, not how it feels. No "unleash", "seamless", "effortless" or exclamation marks.
- Sentence case everywhere.
- One word for each thing:

| Use | Not |
| --- | --- |
| session | transcript, log, chat history |
| video | project, reel, clip (for the whole thing) |
| lane | track, layer |
| clip | segment, block |
| agent | AI, bot, copilot |
| export | render, download, publish |

- The editor on the site and the real editor look the same. If one changes, change the other: the colours are in both `app/app.css` and `public/assets/product/theme.css`.
- Icons come from one set, use `currentColor`, and match the text beside them: 1.5px lines next to regular text.
- The agents are named in this order everywhere: Claude Code, Cursor, Codex, Devin, Kiro. Use their official one-colour logos from `app/landing/agent-logos.tsx`, in the colour of the text beside them, or just their names. No brand colours: they clash with the palettes. Never a drawn look-alike, and never a hint that they endorse us.
- No purple, no glass effects, no gradients on text (the name in the footer, which fades into the ground, is the one exception). Buttons get depth from light and shadow, never a two-colour fill. The wash behind the hero and the footer is the only gradient ground we add.

## Information architecture

```
Site (/)
  Features    code changes, cuts, voiceover, video sizes, test runs, hidden keys
  Editor      the live demo
  Steps       open, edit, export
  Waitlist    form and questions

Editor
  Top bar     video name, save state, Export
  Library     the session and its parts
  Player      the video and its controls
  Agent       ask for changes; swaps to the details of a selected clip
  Timeline    three lanes: video, voice, captions
```

- A new kind of content becomes a new kind of clip on the video lane, not a new lane or screen. A lane is only for things that play at the same time.
- Details of a selected item replace the agent panel. They never open another panel or a window on top.
- Dialogs are only for opening a session, exporting, and things that cannot be undone.
- Anything is at most two clicks from the open video.
- Menus hold five items or fewer. Group by what people want to do, not by how the code is arranged.
- Link and menu names match the heading they lead to.
- Every screen has its own address, so it can be linked and the back button works.
- Headings go in order: one `h1`, then `h2`, then `h3`.

## Before calling a screen done

- [ ] One thing is seen first, and there is one filled button
- [ ] Only tokens, no raw values
- [ ] Every new colour pair is measured
- [ ] Empty, loading, error, hover, pressed and focus states exist
- [ ] Works with the keyboard only
- [ ] Checked at 320, 390, 820, 1024 and 1440
- [ ] Words match the table above
- [ ] New decisions are written into this file

## Open questions

- **Is an error clear enough without red?** It has a heavy border, an icon and words. Watch for this when people first use the form and the editor.

## Decisions

- **2026-12-14** The step pictures play once, in order. As stills they showed a request and a saved file but not that one leads to the other.
- **2026-12-14** The three steps use the Libraries.dev step card. Before, each was text, then a bordered panel, then a bordered window: three boxes to say one thing.
- **2026-12-14** Rebuilt the timeline in the hero and the editor demo as three lanes. Six equal lanes were mostly empty and read as a project chart, and the clips came in six colours with a coloured edge each. One of them named a file the video was not showing.
- **2026-12-14** In a short window the editor section grows. The video used to shrink to 17px wide on a small phone.
- **2026-12-14** The footer's name became something to play with. It already looked half buried, so the letters come up out of the ground. No links or sounds on it: it is the end of the page, not a control.
- **2026-12-14** The hero's picture and upper ridge now rise to the header. Before, 54 to 286px of plain ground sat under it, more on bigger screens.
- **2026-12-14** The pixels became one even grid with a gap, faded by opacity. The dither before it repeated, made checkerboards, and left a stain inside the footer's D.
- **2026-12-14** Every text field in the waitlist form shows an example, the name included.
- **2026-12-14** Rebuilt the waitlist form. The old one counted everyone who skipped a question as a Claude Code user, and its only answer was a line of small text that could fall below the window.
- **2026-12-14** The footer became a floor: the name stands in the hero's pixels, under the links. Before, a plain giant name sat almost on top of the links, beside a second waitlist button.
- **2026-12-14** Pixels came out of the footer's letters and went behind them. Blue and white squares inside the name shouted over the links and looked like a missing picture.
- **2026-12-14** In the session picture the playhead now waits for each frame to open. It used to cross the strip on its own curve and got far ahead of the beams, so the two looked unrelated.
- **2026-12-14** Cut the colours to three a palette: ground, ink and one tint, near 60-30-10. The lanes, diffs, tests, errors, photo and window buttons had brought green, red, amber, orange and teal. The greys follow the palette now too.
- **2026-12-14** The playhead is the brightest ink, not blue. Blue could not be seen over a blue clip.
- **2026-12-14** Filled buttons got a beam too, very faint and led by the pointer. It sits just outside the edge, because light on a white button cannot be seen.
- **2026-12-14** Rebuilt the motion of the statement section. The heading was tied to the scrollbar, and the story restyled the whole page on every frame, so both stuttered.
- **2026-12-14** Buttons are rounder (8 to 14px), raised, and lit by the pointer. Flat ones looked like labels beside the pixels and the product picture.
- **2026-12-14** Added pixels to the hero. They follow the waves and the words, because a clear box round the whole text left only a fringe at the edges of the screen.
- **2026-12-14** The agents' logos are one colour now, following the text. Their orange, green, blue and purple fought with all four palettes.
- **2026-12-14** The session picture now shows one press making the video. Before, it showed what was kept but not that anyone was making anything, or how quickly.
- **2026-12-14** The statement section shows the session opening into its video. The old one had a heading that filled the screen over a bar of unnamed slivers.
- **2026-12-14** The voiceover tile got a microphone that switches on and off, with a wave coming out of it. The glow on its own did not say "voice", so it now sits behind them and rises with the same sound.
- **2026-12-14** The video sizes tile plays one edit in three shapes. The old frames were flat boxes of code with empty space.
- **2026-12-14** Palette rules now start with the element, because the kit's `html[data-ground]` colours were winning and tinted every palette blue.
- **2026-12-14** Ink in dark mode is the default. The editor and its clips are then the only colour on the page.
- **2026-12-14** Theme switching runs in the `<head>` script, not in React. Pressed before React had started, the panel marked the choice but the page did not change.
- **2026-12-14** Added the theme button: system, light or dark, and four palettes.
- **2026-12-14** Pikaicons replaced Lucide and the hand-drawn icons, the kit script's menu icons included.
- **2026-12-14** The voiceover tile loops too.
- **2026-12-14** The sage ground is gone from the whole page. Blue is the only tint, from one token.
- **2026-12-14** "Cuts out the waiting" now loops. It used to freeze on "Ready to edit", which looked stuck.
- **2026-12-14** Geist Mono replaced DM Mono, whose curly "f" looked like a stray third font beside Instrument Sans. Times, sizes and counts left the code font.
- **2026-12-14** The features section became a bento grid of six tiles, using two Libraries.dev effects: the orb while the agent works, and the glow under the voiceover.
- **2026-12-14** Started this file from the landing page's design.
- **2026-12-14** Split editor colours into raw values and named jobs, and switched off Tailwind's defaults, so one-off colours can't creep in.
- **2026-12-14** Added `border-control`. The strongest border before it was 1.7:1, too faint to show where an input is.
- **2026-12-14** Put the hero's editor on a Mac desktop, so it reads as a real app and not a flat dark box.
- **2026-12-14** Libraries.dev is the first place to look for components.
- **2026-12-14** Removed the sage wash from the hero: beside the sky it looked muddy. The ridges are now long smooth waves in blue only.
- **2026-12-14** Added the "Works with" line, and the form, questions and page description now name the same five agents.
- **2026-12-14** The hero gradient became two ridges that respond to the pointer, from a sketch. The straight fade before it had no shape of its own.
- **2026-12-14** Hero rebuilt after review: words centred in a narrow column, the editor wider and running off the foot of the screen, and one playable story in it. The old one left 300px empty under the words and squeezed the editor into a tall box.
- **2026-12-14** The site follows the system's light or dark setting, using the editor's own greys in dark mode.
- **2026-12-14** Product demos are built with the stageshow kit in `app/stageshow/` (MIT). Don't edit the kit; style it from the demo's own CSS.
- **2026-12-14** The fonts load for the whole app, not only the landing page.
