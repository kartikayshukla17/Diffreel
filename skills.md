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
| 30 | **Ink** | Text, surfaces and lines |
| 10 | **Tint** | One hue: the main button, links, the soft grounds behind product pictures, and what the product made |

- **Never add a fourth hue.** A new colour is a new mix of the three, written with `color-mix()` next to the others. This goes for red, green and amber too.
- More ink over ground makes a surface, a line or quieter text. More tint over ground makes a wash. Tint over ink makes a lighter or deeper step.
- Meaning never rests on colour. Added lines have `+` and the tint. Removed lines have `-` and go grey. A pass has a tick or a word in the tint. A failure has a word in quiet ink. An error is full ink with a heavy border, an icon and words.
- Photos are grey with the tint laid over them. Window buttons are grey. Logos are one colour.
- An effect from a library uses our tint. If it adds hues of its own, switch those layers off.
- Keep a blue tint at an OKLCH hue of 260 or less. Above that its pale steps turn lavender.
- Measured on the whole page at 1280 wide, ground / ink / tint: 54 / 35 / 12.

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

Measured contrast in the product pictures, the lowest of light and dark (WCAG asks for 4.5:1 for text):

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

There is one theme, Sky, in dark and light. It is defined in `public/assets/product/theme.css`: first the three colours, then one shared block that mixes everything else. Dark is the default (`DEFAULT_THEME` in `app/landing/theme.ts`), whatever the system says. The theme button in the header switches between the two, sets `data-mode` on `<html>` and saves the choice.

| | Ground | Ink | Tint |
| --- | --- | --- | --- |
| Dark | `#0b0c0e` | `#f1f2f4` | `#5a97ff` |
| Light | `#ffffff` | `#111111` | `#0b57d0` |

- The theme button is a switch, not a menu. It shows what a press gives: the sun in the dark, the moon in the light. Its name says the same: "Switch to light mode".
- No second palette. Light and dark are the only choice.
- Never write `@media (prefers-color-scheme)` for a colour. It ignores the theme button. Use a token, or `light-dark()`.
- Links and focus rings use `--p-accent`, the button `--p-action`. Both are the tint today, but they are two jobs.
- Product pictures are dark in both modes and use `--d-*`. Parts of one that lie on the page itself, such as the cut strip, use the page's three (see the lanes in `theme.css`).
- Canvas effects cannot read tokens. Give them `useTheme()`, or set a token as the canvas's CSS `color` and read that, as `hero-pixels.tsx` does. The voice glow keeps a copy of the tints in `voice-tile.tsx`, so change both.

| Token | Use it for |
| --- | --- |
| `--p-bg`, `--p-surface` | Page, and the panels on it |
| `--p-ink`, `--p-muted` | Text, supporting text |
| `--p-action`, `--p-action-ink` | Main button, and the words on it |
| `--p-tint` | The one hue |
| `--p-inv-bg` | The one contrasting section |
| `--ground-bg`, `--ground-muted`, `--ground-accent` | The soft ground behind product pictures, muted text on it, and the pixels |
| `--wash-from`, `--wash-cool` | The hero above the first ridge, and under both ridges |

Lowest contrast measured in light and dark: muted text 6.1:1 on the page, 5.5:1 on a surface and 5.0:1 on a wash. `--ground-muted` is 7.1:1 on its ground. Button words are 6.3:1.

**The gradient.** Only the hero and the footer have one, so the page ends where it began. Two ridges, from a hand sketch, split it into bands of one hue: plain page colour, then the wash, fading out, then the wash again. A ridge is a long rolling wave with no short bumps or flat ends. The shapes are in `app/landing/hero-ridges.tsx`. The ridges have no outline, because a line behind text reads as an underline. They lean towards the mouse and settle back. On touch they follow the finger, and lean once by themselves as the hero opens. They never move under reduced motion. If you change a wash colour, keep `--p-muted` at 4.5:1 or more on it. The footer takes the same wash, plain behind its words and tinted at the foot.

**The pixels.** One even grid: 6px squares with a 2px gap, all the same size (`app/landing/pixels.ts` and `pixels.css`, shared by every field). Strength is shown by opacity only, with a fine irregular grain, so a field fades out and never ends on a line. Never an ordered dither: it repeats and clots into checkerboards. Squares never touch. In the hero, both ridges break up along their crests, and more rise from the foot of the hero (`app/landing/hero-pixels.tsx`). One colour, `--ground-accent`. They go round every line of words, coming back gently over 64px, and never sit behind text. A slow light travels along them, the hero's pause button stops it, and they light up under the mouse. Under reduced motion they stand still. Only the hero, the footer and the waitlist's answer have them.

**The footer.** Words and links on top, the name as the floor of the page (`app/landing/footer-floor.tsx`), from edge to edge of the column. The letters are solid ink and sink into the ground at the foot. The hero's pixels lie behind them in `--ground-accent` and stop at the edge of every letter, so they read as one field with the name in front, never as patches inside it (half-size squares on a phone). They rise once, in 1.1 s, then only the pointer lights them, so there is no pause button. The letters are half sunk in the ground, and they answer the pointer: those near it rise by up to 7% of the type size on a spring, a press pushes one down, and letting go (or a tap) sends a wave through the letters and the squares. One small wave runs through on first sight, to show that it can. The fade belongs to the ground and stays still, so a rising letter gets more solid. The name is decoration: it does nothing else, holds no link, and stands still under reduced motion. The whole footer fits on one screen: short windows close the gaps first, then the name gets smaller. If it still does not fit, the footer grows and scrolls. It never cuts the name off. Never put pixels inside letters: a checkerboard of two strong colours flickers and is hard to read. No button here: the header keeps the waitlist one in view.

### Type

Two fonts, never a third. Geist for everything, Geist Mono only for real code and terminal text. Times, sizes, counts and rulers are Geist with `tabular-nums`.

| Editor class | Size / line | Use it for |
| --- | --- | --- |
| `text-time` | 11 / 16 | Timeline times only, with `tabular-nums` |
| `text-label` | 12 / 16 | Lane names, field labels, counts |
| `text-ui` | 13 / 18 | The default in the editor |
| `text-body` | 16 / 24 | Reading text, and inputs on touch screens (smaller makes iOS zoom in) |
| `text-title` | 20 / 28 | Dialog and empty-state titles |

Site, in `public/assets/product/sizes.css`: `--t-h1` 2.25 to 3.5rem and `--t-h2` 1.75 to 2.5rem, both smaller in a short window as well as a narrow one. `--t-h3` 1.375 to 1.5rem, `--t-card` 1.125 to 1.25rem, `--t-lead` 1.125rem, `--t-body` 1rem, `--t-small` 0.875rem, `--t-label` 0.8125rem. `--t-stat`, 1.75 to 2.25rem, is a big number in a picture. Weights are 400 and 500. Emphasis comes from size and colour, not bold.

The product pictures on the site use the editor's sizes, so the two match: `--d-t-time`, `--d-t-label`, `--d-t-ui` and `--d-t-body` are the editor classes above, `--d-t-code` (0.875rem) is code, and `--d-t-min` (0.5625rem) is the floor for type that scales with a small picture.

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

### Where sizes live

- Every font size, space and corner on the site comes from `public/assets/product/sizes.css`. A component never writes one of its own: it uses a token, and a resize is made there once. `app/landing/css-scales.test.ts` fails on a fixed size in our CSS. Widths, heights and positions are a component's own geometry and may be written out.
- rem for sizes and spaces, so they follow the reader's text size. em for what belongs to the text beside it, such as letter-spacing. px only for 1 or 2px hairlines, borders and shadows.
- Corners: `--r-sm`, `--r-md`, `--r-lg` (the kit's) on the page, `--d-r-clip`, `--d-r-control`, `--d-r-panel` and the playhead's `--d-r-knob` in product pictures.
- The kit (`public/assets`) is a cascade layer (`app/landing/kit.css`), so a plain selector of ours always beats it. Never outweigh the kit with an id, a doubled class or `!important`, and never edit its files: change the value in `sizes.css` or our own CSS.
- Shared parts are in `app/landing/parts.css`: `.pane` is the page's one card, with `.pane__copy` for its heading and line and `.pane__fade` for a picture that runs past its foot, and `.pause-btn` is the pause button. A new section starts from these before writing its own.

### Editor frame

`h-topbar` 48, `w-library` 264, `w-agent` 344, `h-controls` 48, `h-timeline` 260, `h-ruler` 24, `h-lane-video` 96, `h-lane-voice` 48, `h-lane-captions` 32. All other spacing uses Tailwind's 4px steps.

### Video frames

What the exported video shows, drawn in `app/editor/core/composition.ts` with the editor's colours, the two fonts and Pikaicons. The player and the export draw the same frames.

- One clip fills the frame at a time. Where clips overlap, the one that started last is on top. Captions sit at the foot, over everything.
- A 1920-wide frame shows at about a fifth of its size on a phone, so no text is under 40px: labels 40, code and output 44 on 68px lines, messages 60, captions 52, a commit 72.
- Every frame is one panel on `screen`: a label row (icon, then who or what) over the content.

| Moment | Label | Shows |
| --- | --- | --- |
| Ask / reply | "You asked" / "The agent replied" | The words, up to 5 lines |
| Code change | The file's path from the project folder | Up to 8 lines, `-` and `+` in front, then "6 more lines" |
| Test or command | What it did | `$ command`, the last 4 lines of output, then "Passed" or "Failed" with a tick or a cross |
| Commit | "Committed" | The message |
| Web | "Looked up a page" / "Searched the web" | The address or the search |

- Long code and output are cut to the lines that matter, never shrunk. A change keeps up to 3 removed lines and fills the rest with added ones.
- Words given to a clip (`diffreel text`) replace the frame's words or label; the code and the pass or fail stay.
- Fonts are files in the package, copied in at export: nothing is fetched while a video renders.
- The end card: "Made with Diffreel" and `diffreel.vercel.app`, 2 seconds, after the last clip and not on the timeline. On unless the video file says `endCard: false`.

Measured on their real backgrounds: primary on `surface` 16.0, output 10.7, labels 6.7, "Passed" 8.0, "Failed" 6.7, code lines on the added and removed grounds 13.1 and 13.6, captions 14.2, the search icon on its field 5.9. HyperFrames' own check passes all 19 text checks.

## Component sources

Look here before building an effect or a component from nothing:

- **[Libraries.dev](https://github.com/kartikayshukla17/Libraries.dev/tree/main)**: our first stop for React effects. Use it again and again.

| Package | Use it for |
| --- | --- |
| `border-beam` (installed) | Light that travels round a card, button or input. On buttons use `ButtonBeam` (`app/landing/button-beam.tsx`). Its colour looks are all switched off: it draws one line in the tint. On a filled button use `<ButtonBeam outside />`. It ignores reduced motion, so `buttons.css` hides it there |
| `thinking-orbs` (installed) | An agent that is working |
| `bot-avatars` | A face for an agent |
| `liquid-gooey` (installed) | Pieces that run together into one thing, or part again: the kept moments in "Cuts out the waiting". It moves them; a solid shape takes over once they settle, because the joined edge is never quite straight |
| `voice-glow` (installed) | Voice input and voiceover. Goes behind a microphone and a wave, never on its own |
| `metal-fx` | Metal on buttons, icons, text |
| `img-fx` | A loader that turns into the image (needs `three`) |

  It has no card package. Its cards are page styles in `sites/home` (`how-to-use.html`, `public/assets/site.css`, also MIT): copy the design into our tokens, as `steps.css` does.

  Install one with `npm install <package>`. They are MIT. The models and their kits (Magnetic UI, Voice position, Mood recognition) are not: they need a paid plan in a commercial product. Give an effect our tokens, use one per tile and two per section at most (the cutting tile has two, the orb and the liquid, because one says what the agent is doing and the other shows it), and check it under reduced motion. Inside a stage, pass `theme={useTheme()}`, because `auto` reads the stage's theme and not the page's. Give `voice-glow` our own colours: its stock ones have a lilac rim.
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
- An agent whose sessions Diffreel cannot read yet is followed by the word "soon" in `--p-muted`. Remove the word in the same change that makes its sessions readable.
- The hero's editor sits on a Mac desktop: a landscape photo, a menu bar, and the window in front with the sun just above it. The photo is `public/assets/img/desktop-*.webp`, CC BY 2.0, and its credit stays in the footer. White text on the menu bar is at least 4.5:1 over the brightest part of the sky. Never use Apple's own wallpapers or logo. Only the hero has a desktop.
- One pause button, in that menu bar, stops everything in the hero that moves by itself.
- A demo that moves for more than 5 seconds has a pause button, loops with a visible cause (undo), and shows its finished frame under reduced motion.

## Above the fold

Site, at 1440x900, 1024x768, 820x1180 and 390x844:

- The first screen shows what it is, who it is for, the product itself, one hard fact and the main button, with no scrolling.
- The heading names the product type and the audience in eight words or fewer: "Video editor for AI coding sessions".
- The lead is one sentence. It says what goes in and what comes out.
- The hero is exactly one screen, on every device. From 1024 wide the words sit beside the product; below that they stack. No heading from the next section shows. Only very small phones (320 wide), a phone on its side, and large text may run longer.
- Under 768 wide the words take what they need and the product gets all the height that is left. Its window is drawn whole, with the photo all round it: the fold never cuts it. On a phone it is simpler from the start: the menu bar, the video with its caption, the request and one strip of frames. No title bar, file name, size label, ruler or voice lane. With less room it drops, in order: shorter frames; then the caption; then the unchanged code. The video, the request and the clips always stay, and code is shown in whole lines only.
- Measure a phone with its browser bars showing (`svh`): 390x664 and 412x785, not only 844 and 922.
- The words are centred in their own column, never left at the top with empty space under them. From 768 wide the product runs off the foot of the screen, below its timeline. From 1024 it takes about two thirds of the width. Nothing readable is cut.
- The product's desktop starts 32px under the header from 1024 wide (up to 1040px tall). When the window cannot get wider, the photo shows more sky and water above it. The upper ridge and its pixels reach up to the header, so the top of the hero is never a plain band.
- No carousel, autoplaying sound, pop-up or cookie wall over the hero.
- The heading and button are readable before any script or picture has loaded.

Editor, at 1440x900: the video, playback controls, all three lanes and the Export button are visible without scrolling. Only the library, the agent's messages and the timeline scroll, each inside its own area.

## CTA

- One main action per view. Site: **Join the waitlist**. Editor: **Export**.
- Only the main action is filled. On the site it is the tint. In the editor it is light with dark text.
- The header may repeat the hero's main action with the same words and the same destination. Never two different filled buttons on one screen.
- One secondary action at most beside it, unfilled, for people who are not ready: "Try the editor".
- A label is a verb and an object, in sentence case, the same everywhere: "Join the waitlist", never also "Sign up" or "Get early access".
- Buttons on the site are 2.75rem (44px) tall on a phone, a tablet and any touch screen, and 2.5rem (40px) with a mouse from 1024px. In the editor they are 28px with a mouse, with a larger invisible click area.
- Say what happens next, close to the button. After a click, show progress if it takes over 300ms, then the result in words.
- Ask only for what is needed. Name and email are required; everything else is marked optional or has a default.
- **The waitlist form** (`app/landing/waitlist-form.tsx`) is the model for every form. Never pre-select an answer: people skip it and we count it as theirs. Offer a short list of choices as buttons, not a menu, and let people pick more than one when that is the truth. An optional field starts one line tall, so it never outweighs the required ones.
- Field edges use `--p-control`, at least 3.5:1 on the panel and on the field. The field someone is in has a ring with a gap round it. A field to fix has a 2px edge, an icon and words. The two must never look alike.
- While a form sends, the button keeps focus and its beam runs round it. After 300ms its words change to "Joining…". If it fails, every answer stays.
- The answer takes the form's place, says what happens next and to which address, and offers one thing to do now and a way to correct a wrong address.
- Never disable the main button to signal a missing field. Let people press it, then show what to fix beside the field.
- Every button has hover, pressed, focus, loading and disabled states.
- **Site buttons** have 14px corners and are raised off the page. All of it is in `public/assets/product/buttons.css`, so a new `.btn` gets it for free.
  - Filled: flat token colour, a light top edge, a shaded foot, and a glow in its own colour. On hover it rises, the glow gathers under the pointer, and a faint beam lights a 1px line 3px outside its edge. The line is the tint at 55% strength. It must stay quieter than the words: if you notice it before the label, turn it down.
  - Unfilled, theme and menu buttons: a raised face with a soft shadow. On hover a light follows the pointer across the face, and a beam lights the edge of "Try the editor".
  - The beam follows the pointer. It starts on the side the pointer came from, and drifts on slowly (8 s a round) when the pointer rests. With a mouse no button has one at rest. Where nothing can hover it drifts the whole time, and keyboard focus on a filled button shows only the focus ring.
  - Pressed: it sinks 1px, shrinks to 0.97, and its shadow goes inside.
  - The beam also means "working": it runs round "Make video" while the video is being cut.
  - Pause buttons stay flat: they are quiet controls, with a round grey ground on hover.
  - On a phone the second button in a row is a text link, with no body, shadow or beam.
- Buttons inside product pictures are 8px or 10px, with the same light edge and a smaller glow.

## Responsive

- Check 320, 390, 768, 820, 1024, 1280 and 1440. Nothing scrolls sideways or overlaps at any of them, or at 200% zoom.
- Change the layout where it stops fitting, not at a device's name. Inside components, use container queries.
- **Site on a phone:** one column, words before picture, full-width buttons inside the margins, full-screen menu. The hero's two actions share a row, to leave the height to the product.
- Product pictures get simpler on a phone: fewer lines and lanes at a readable size, never a shrunken desktop screenshot.
- **Editor, as space shrinks:** under 1280 the library folds to a button. Under 1024 the agent does too. Under 640 the timeline keeps the video and voice lanes, without names or captions. The video and play button are never hidden.
- On a phone a section is as tall as what it holds, never stretched to fill the screen. A link to it stops the heading 24px below the bars.
- The waitlist form comes before the questions in the page, so a phone shows it right under its heading. From 1024px the questions sit beside it.
- A product picture on a phone gets its height from its width, and its text is sized from the picture (`cqw`).
- Touch targets are 44px with at least 8px between them. Nothing depends on hover.
- **Sizes are in `rem`** (1rem is 16px at the default setting), so the page follows the reader's own text size. `@media` widths are in `em`, `@container` widths in `rem`. This file gives sizes in px because they are easier to read: divide by 16.
  - Only these stay in px: lines of 1 or 2px, focus rings, shadows, and the drawing inside the hero's stage, which is drawn at a fixed size and scaled like an image.
  - On a phone, text inside a product picture is `min(rem, cqi)`: it follows the reader, and stops where the picture is too narrow for it.
  - Check a change with the browser's text size at 20 and 24px as well as 16, at 320 and 412 wide.
- Under 20em wide the header keeps only the name and the menu button.
- **On touch, hover effects that move run by themselves, all the time.** The beam and the light on buttons, the hero's ridges and pixels, and the footer's letters. Use `byItself` or `wander` in `touch.ts`: they run only where nothing can hover, only on screen, and never under reduced motion or while the page is paused.
  - The hero's pause button stops all of it on the whole page, through `data-paused` on `<html>`. A new effect must obey it.
  - Anything that stays on screen for the whole visit, like the header's button, has a cost on every page. Measure it (4× slowed CPU, phone size): the header button's light and beam keep it about 18% busy, against 3% without them. Open: get that down.
  - Effects that only say "you are on this" (a link's colour and underline, the grey ground of a quiet button) stay for the press. Always on, they would make everything look selected.
- **A press has its own look too.** `button-light.ts` puts `data-lit` on whatever a finger presses and takes it off 450ms after, so give a `[data-lit]` rule to anything with a `:hover` rule. Text fields are the exception: focus does that job.
  - Effects that follow the mouse follow the finger too, scrolling included (`followFinger` in `touch.ts`), and more gently: the ridges lean 0.24 and not 0.36.
- **Dragging.** While the finger is down, the thing stays exactly under it, with no easing. A finger that starts on it but goes up or down scrolls the page and changes nothing. A second finger is ignored.
  - A strip keeps the speed it is let go at, fades out, and stops at any touch, wheel or key. It gives a little past its ends and springs back with no bounce. Under reduced motion it just stops.
  - A playhead has no momentum: it stops where it is put.
  - Never let a native range thumb do the pointer's work. It stops short of both ends, so the playhead drifts up to 8px from the finger. Keep the range for the keyboard and screen readers.
  - Where nothing can hover, the hero sweeps once as it opens, and a button's beam goes round once when it first comes into view. Once only, under 5 seconds, so neither needs a pause button. Not in the header.
- A refresh always opens on the hero. A link to a section still goes to that section.
- Every `:hover` style goes inside `@media (hover: hover)`, or it sticks after a tap. Anything that can be tapped has an `:active` style, because the browser's own tap flash is off. Never turn off zoom.
- Decoration that needs a package (`border-beam`, `voice-glow`) loads after the page works: wrap it in `Later` (`app/landing/later.tsx`) and import it with `lazy`. For the beam, import `BorderBeam` from `app/landing/border-beam.tsx`.
- Dragging always has another way: arrow keys on the playhead, and buttons or fields for trimming.
- Full-height areas use `100dvh` or `svh`, never `100vh`. On the site a section is at least one screen (`min-height: 100svh`) and never locked to it, so a short window makes it longer instead of running it over the next one. Check 1440x700 as well as 1440x900. Boxes with text use a minimum height, never a fixed one.

## Alignment

- Every section opens the same way: the heading on the left edge, its line of text under it, then `--head-gap` (48px, 32 on a phone). Never put the text in a second column beside the heading.
- A grey second sentence in a heading starts its own line (`section-head__more`).
- Two columns start at the same height and end at the same height. The second one starts on column 7 of 12, in the waitlist and in the footer, small print included.
- The editor window has one inset, 12px: the title, the list, the chat and the lane names all start on it.
- Size things from their column (`cqi`), not the window (`100vw`), which counts a scrollbar the column does not have.

## Whitespace

- Space groups things first. Use a background second and a line last.
- The gap between groups is at least twice the gap inside a group.
- **Site:** above each section, the header and the page timeline plus 1.25 to 2rem; below it, 2 to 4.5rem; 1.5 to 3rem from heading to content. All three follow the window's height, so a short laptop keeps its sections on one screen. On a phone, 4.5rem above, 2.5rem below and 2rem to the content. Side margins are 5, 3 and 1.5rem. One idea per screen.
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
- Build tiles with `Tile` and `Picture`; a tile is a `.pane`. A picture is drawn at the size of its slot and never scaled. One that runs past the tile's foot fades out there (`fade`), so it never looks cut off.
- A picture is served on its result, so no tile is ever empty: before scripts run, in a screenshot, or above the fold. Once it is off screen it goes back to its first frame, which shows the scene waiting (faint rows, a faint line, a bar where a value will be covered), never a blank. It plays once when half of it is on screen, then rests on its result. The exceptions are the cuts, the voiceover and the video sizes: they loop, their effect never freezes, and each has a `PauseButton`. A frozen effect looks broken.
- A state is never shown by movement alone. The microphone is outlined with a line through it when off, and filled when on.
- The voice is a wave that starts at the microphone and moves outward. It is ours (`voice-wave.tsx`), takes the page's ink, and goes quiet when the microphone does. The glow behind it follows the same level, stays behind the microphone and the words, and fades right out when the microphone is off.
- The three video sizes play the same moment at once, from one timeline under them. Code is broken again for each shape, never shrunk.
- Under reduced motion a tile shows its result from the start. An effect that draws nothing there needs a still stand-in.

## Step cards

`app/landing/steps.tsx` and `steps.css`. This is the "How to use" card from Libraries.dev (`sites/home/how-to-use.html`, MIT), in our tokens. Use it for any numbered steps.

- One surface per card, the bento tile's (`.pane`): same ground, radius, inset and type. Never a window in a panel under loose text.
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

## The page timeline

`app/landing/page-timeline.tsx`, fixed under the header. It is the page's scrollbar, drawn as the product: each section is a clip, and scrolling plays them.

- The clips run left as the page goes down and right as it goes up. The playhead crosses the screen from edge to edge at the same time, so the bar is full at both ends of the page.
- A clip is as wide as its section is tall. The sound in it is the page's own words: louder where there is more to read. What has been seen is in the tint.
- It follows the scroll exactly, with no easing. Only its entrance and the light on the playing clip have a duration.
- The browser moves it, on the scroll's own timeline (`ScrollTimeline`), never a script after each scroll: a script is a frame behind the page and stops whenever the page is busy. Only a pull past either end is moved by script, because a finger is doing it. Anything else tied to the scroll follows the same rule.
- Press a clip to go there. Drag the clips and they stay under the finger. Drag the playhead and it does.
- It comes in after 40px of scrolling, so the first screen stays the hero's. Header and timeline read as one bar: the line under the header moves to the foot of the timeline.
- It is for the pointer only, like a scrollbar: hidden from the keyboard and screen readers, which have the page and the header's links. Never put anything in it that cannot be reached another way.
- Under reduced motion the whole page fits in the bar and only the playhead moves.
- Both bars together are `--nav` + `--strip` (60 + 34, on a phone 56 + 30). Anything fixed, linked to or sized against the header uses both.
- A new section needs a line in `SECTIONS`.

## The session picture

`app/landing/statement.tsx`, under "Turn AI coding sessions into videos, fast". It answers one question: how does a session become a video, and how much work is it?

- It is a story with a cause: a raw session, one press of "Make video", the cut, then the video plays. Never open on the finished result alone.
- The length counts up as scenes are found, so the video is seen being made. The cut takes about 3.4 seconds here.
- Say "fast" and show it, but give no time for a real cut until we have measured one.
- "Make video" is a real button. It starts the story again and is not the filled button, which stays "Join the waitlist".
- The strip is the whole session and is drawn to scale: 1:32 of 2 h 14 min is 1.1% of it, so the kept moments are thin lines. Never widen them to look better. The beams do that job.
- Each kept moment opens through a beam into the frame it becomes. A beam is a fan of 1px strands over a faint light, brightest at the moment, never a solid shape. Until its moment is found it is fully clear, not only moved away, because a thin slice can show between pixels.
- The strip is nearly flat while the agent waits and tall round a kept moment. The unread half has no gaps, so it gives nothing away. Once read, the bars step aside for the moment's line. The frames use the same five scenes and times as the editor demo (0:00, 0:12, 0:36, 0:52, 1:10). Change one and change the other.
- It runs across from 1100px of room, and down the page below that.
- The heading is one line, as wide as the picture under it, up to the size of the main heading (`--t-h1`): on a wide screen it stops there and is narrower than the picture. Below 600px of room it is two or three balanced lines. Its size is the column width over the measured width of the words (`statement.css`), so new words need a new number. It enters once, word by word, on its own clock. Never tie text to the scrollbar: it jumps with every step of a mouse wheel.
- The story runs on one clock (`createStory` in `app/landing/story.ts`) and moves only `transform` and `opacity`. React knows which part of the story is showing, never the frame.
- While cutting, the playhead never runs ahead of what it finds. It hurries through the waiting and nearly stops on each kept moment until that beam has landed and its frame is open (within 2% of the strip). Its pace and the beams' start times come from one table (`READ` and `FOUND`), so change them there and never one alone.
- The scene that plays has light going round it (`frame-beam.tsx`, `border-beam`). There is one light for the whole film: each extra one adds a stylesheet, and the page restyles and stutters.
- The frames take their dark colours from the `dkv` class. So does the picture in the Features menu. Without it the tints, the code highlights and the playhead all vanish with no error.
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
- The open menu covers the page, so `main` and `footer` are `inert` while it is open and Tab goes round the menu. Escape closes it and returns to the menu button.
- Pictures of the product are `inert`, not only `aria-hidden`. An effect inside one can hold something the keyboard stops at.
- No fake urgency, no invented numbers, customers or reviews, and no feature shown as ready before it is.

## Brand consistency

- The name is **Diffreel**, one capital. The mark is the dots.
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
- The agents are named in this order everywhere: Claude Code, Cursor, Codex, Devin, Kiro. Use their official one-colour logos from `app/landing/agent-logos.tsx`, in the colour of the text beside them, or just their names. No brand colours: they clash with the one tint. Never a drawn look-alike, and never a hint that they endorse us.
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

## The editor

`diffreel open <video>` serves the editor from `app/editor/`: `server/` is the local server, `ui/` the page.

- The page is built once, in memory, when `open` starts (esbuild, `server/bundle.server.ts`). Never a development server, and nothing keeps running after the page closes.
- Its tokens are taken from `app/app.css` as it builds, so the editor and the tokens never drift. `ui/editor.css` uses them as `var(--background-color-surface)` and so on: never a hex value.
- The player is HyperFrames' own `<hyperframes-player>`, playing the composition the export renders. Its script and runtime are served by the editor, never fetched from a CDN.
- The timeline has the site's three lanes. Clips on the chat, code, terminal and browser lanes of the file all sit on the video lane, and keep their own lane when moved.
- The panel lists changes, newest first, with Undo and Redo at its head. Selecting a clip swaps it for the clip's details. Escape goes back.
- Keys: Space plays and pauses, the arrows move the playhead 1 s (5 s with Shift), Home goes to the start, S splits the selected clip at the playhead, Delete removes it, Cmd or Ctrl and Z undoes, with Shift redoes.
- A refused edit shows its sentence in a notice with a heavy edge and an icon, and changes nothing. A file that can't be read keeps the last good video on screen with the reason above it.
- Only the editor's own page may change the video: the server checks the origin of every change.
- Secrets: the page is sent the video with its secrets already drawn as dots, and the list of them without their values. A Secrets button in the top bar, with the count, shows only when there are some, and swaps the panel for the list. Each row says its kind, its start and end in code type, "Drawn as dots" or "Shown as it is" with an eye icon, and the clips it is in as links. Its button is "Let through" or "Hide again". Rows are outlined, not filled, because they hold a filled button.
- Export is never disabled for secrets. Pressed before the list has been seen, it says why in the notice and opens the list; once the list is on screen, it says to press Export again.
- Footage: a video file dropped anywhere on the editor is added at the playhead, with a dashed outline and "Drop to add it at the playhead" while it is over the page. "Add footage" beside the time does the same without dragging; under 640 wide it shows only its icon. Dropped files are kept in a `footage` folder beside the video.
- Size: 16:9, 1:1 and 9:16 sit beside the time as one control of radio buttons. The player shows the chosen shape and Export makes it. The choice is the page's, not the file's.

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

- **2026-12-20** Square and tall videos keep the same type size as wide ones and wrap code and output to the frame's width, so a phone shows them as readably as the wide one. In a tall video the captions sit 264px above the foot, where phone apps put their buttons.
- **2026-12-19** Secrets are drawn as dots in the editor too, not only in the export, so the timeline and the player never show what the file will hide. Being on screen in the Secrets list counts as seen, the same as running `diffreel secrets`.
- **2026-12-19** The real editor is built in memory by `diffreel open`, with its tokens taken from `app/app.css` as it builds, so there is one place to change them. Its timeline uses the site's three lanes, so the editor and the site's picture of it match.
- **2026-12-18** Video frames are drawn at phone size: a 1920 frame shows at a fifth of its size on a phone, so the smallest text is 40px, and long code is cut, never shrunk. A code change marks its lines with `-` and `+`, and a test says "Passed" or "Failed", so neither depends on colour.
- **2026-12-18** Exports end with a 2-second "Made with Diffreel" card, on by default; `--no-end-card` turns it off and the video file remembers.

- **2026-12-18** The page was too big for a laptop screen: headings up to 75px, 44px buttons, sections locked to the window's height that cut off the editor demo and the bento code in a short window. Headings are now 56 and 40px at most and shrink with the window's height too, buttons are 40px with a mouse, the space around sections follows the window's height, and every section grows instead of cutting its content off.
- **2026-12-18** Every size moved into `sizes.css`, and the parts several sections had each written for themselves (the card, its heading and line, the pause button) into `parts.css`. 208 fixed sizes in the components became tokens, and a test keeps it that way.
- **2026-12-18** The kit became a cascade layer. Our components' CSS loaded before the kit's, so the kit silently won: the hero heading ignored its own size, and the 60px header decided on 2026-12-14 had stayed at 72px.
- **2026-12-18** The statement heading stops at the main heading's size. Stretched to the column, it reached 76px, the biggest type on the page.

- **2026-12-18** The "Works with" line now says "soon" after Cursor, Devin and Kiro, because Diffreel does not read their sessions yet.
- **2026-12-16** The page timeline moves on the browser's scroll timeline. Moved by script, it trailed the page and jumped whenever a bento tile or the hero's editor kept the page busy.
- **2026-12-15** Hover effects run by themselves on touch screens. Shown once, or only under a finger, most people on a phone never saw them.
- **2026-12-15** The phone hero became one screen. It was about 1,140px tall, so the fold cut the editor through its video and hid the timeline.
- **2026-12-15** Dragging and the menu were reworked for phones. Scrolling past the editor used to move the video, and Tab went from the open menu into the page behind it.
- **2026-12-15** Phones and tablets got the hover effects, quieter. Before, the ridges, the pixels, the beam and the lights were only there for a mouse.
- **2026-12-15** A refresh opens on the hero. The browser used to go back down to the section still named in the address.
- **2026-12-15** Sizes moved from px to rem and em. In px the page ignored a reader who had set larger text.
- **2026-12-14** Reworked the page for phones. The waitlist form was a full screen below its own heading, sections were stretched to fill the screen with empty space, and taps flashed blue and left buttons looking hovered.
- **2026-12-14** The page got its own timeline as a scroller. The header went from 72 to 60px to make room for it. It shows what the product is on every screen, and it is the only thing on the page tied to the scroll.
- **2026-12-14** One theme: Sky, dark by default. Ink, Lagoon and Honey are gone, and so is "System". The theme panel became a single dark and light switch. Older lines here that name other palettes are history.
- **2026-12-14** The strip in "Cuts out the waiting" uses the session strip's language: thin bars for waiting, solid pieces for what is kept. The pieces now flow into one playable video and the waits shrink to dots. Before, they were loose blocks that never became anything.
- **2026-12-14** The beams became fans of fine strands. As solid bells they were the heaviest thing on the page and hid the idea that a short moment opens into a scene.
- **2026-12-14** Lined the page up: one way to open a section, columns that end together, one inset in the editor. The statement heading had been 3% too wide for its line, so it always broke in two above a picture that ran edge to edge.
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
- **2026-12-20** Fixes after review: bento pictures are served on their result and wait on a frame that is never empty; the redaction covers are a quiet grey in dark mode, where white bars were the brightest thing on the page; the code tile sizes its type from the tile on a phone, so no line is cut; the phone hero lost its title bar, file name, size label, ruler and voice lane.
- **2026-12-19** Instrument Sans was replaced by Geist, which sits with Geist Mono and holds its shape at small sizes. The statement heading (`5.7cqi`) and the footer name (`32.4cqi`) were re-fitted by calculation, not by eye: check them in a browser.
- **2026-12-14** The fonts load for the whole app, not only the landing page.
