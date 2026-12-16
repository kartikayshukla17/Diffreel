import { type PointerEvent, useEffect, useRef, useState } from "react";
import { BorderBeam } from "./border-beam";
import { LINE } from "./button-beam";
import { useTheme } from "./theme";
import "./page-timeline.css";

/*
  The page as a timeline, under the header. Each section is a clip as long as the section is tall, and
  scrolling plays them: the clips run left as you go down and right as you go up, while the playhead
  crosses the screen from the first edge to the last.

  It is a scrollbar, so like one it is for the pointer only. The keyboard and screen readers have the
  page itself, and the same links in the header.
*/

const SECTIONS = [
  [".hero", "Intro"],
  ["#features", "Features"],
  ["#editor", "Editor"],
  ["#statement", "Session to video"],
  ["#steps", "Steps"],
  ["#waitlist", "Waitlist"],
  ["#contact", "Credits"],
];

const EDGE = 12; // px the clips and the playhead keep from the sides of the screen
const PITCH = 4; // px from one line of the sound to the next
const SOUND = 20; // px: how tall the sound can be
const SHOW = 40; // px scrolled before it comes in, so the first screen stays the hero's
const REST = 180; // ms without movement before the page counts as stopped
const GLIDE = 325; // ms: how slowly a flick fades, the same as a phone's own scrolling
const FASTEST = 3; // px a ms: a harder flick goes no faster
const PULL = 60; // px: the most the strip gives when it is pulled past its end
const SPRING = 0.02; // per ms: how firmly it comes back from there, with no bounce
const STEPS = 64; // points on the way down the page that the browser draws between: under 0.1px off

// Not in TypeScript's DOM types yet. Chrome and Safari have it; elsewhere the strip is moved by script
declare const ScrollTimeline: (new (options: { source: Element }) => AnimationTimeline) | undefined;

type Clip = { name: string; top: number; from: number; wide: number };
type Film = { long: number; clips: Clip[]; sound: string };

/** How much there is to read at each step down the page, 0 to 1: the sound is the page's own words */
function loudness(steps: number, tall: number) {
  const words = new Float32Array(steps);
  const range = document.createRange();
  for (const part of document.querySelectorAll("main, footer")) {
    const texts = document.createTreeWalker(part, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const length = texts.currentNode.textContent?.trim().length;
      // The name on the floor of the footer is a picture, not something to read
      if (!length || texts.currentNode.parentElement?.closest(".floor")) continue;
      range.selectNodeContents(texts.currentNode);
      for (const line of range.getClientRects()) {
        const from = Math.max(0, Math.floor(((line.top + scrollY) / tall) * steps));
        const to = Math.min(steps - 1, Math.floor(((line.bottom + scrollY) / tall) * steps));
        // Each line starts firmly and trails off, as it does when it is read aloud
        for (let i = from; i <= to; i++) words[i] += line.width / (1 + (i - from) * 1.4);
      }
    }
  }
  const loud = [...words].sort((a, b) => a - b)[Math.floor(steps * 0.95)] || 1;
  return Array.from(words, (n) => Math.sqrt(Math.min(1, n / loud)));
}

function measure(width: number, still: boolean): Film {
  const tall = document.documentElement.scrollHeight;
  const room = width - EDGE * 2;
  // Under reduced motion the whole page fits, so only the playhead moves
  const long = still ? room : Math.max(1500, Math.round(width * 2.2));
  // A clip starts where a link to its section stops the page
  const bars = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  const starts = SECTIONS.flatMap(([at, name]) => {
    const part = document.querySelector(at);
    if (!part) return [];
    const margin = Number.parseFloat(getComputedStyle(part).scrollMarginTop) || 0;
    const top = part.getBoundingClientRect().top + scrollY - margin - bars;
    return { name, top: Math.max(0, top) };
  });
  const clips = starts.map(({ name, top }, i) => {
    const end = starts[i + 1]?.top ?? tall;
    return { name, top, from: (top / tall) * long, wide: ((end - top) / tall) * long };
  });

  const loud = loudness(Math.floor(long / PITCH), tall);
  let sound = "";
  for (const [i, level] of loud.entries()) {
    const x = i * PITCH + 1;
    // Clear of the words at the start of a clip, and of its end
    const free = clips.some((c) => x > c.from + c.name.length * 7 + 22 && x < c.from + c.wide - 8);
    if (!free) continue;
    const half = Math.max(1, (level * SOUND) / 2);
    sound += `M${x} ${(SOUND / 2 - half).toFixed(1)}v${(half * 2).toFixed(1)}`;
  }
  return { long, clips, sound };
}

/**
 * Where the playhead is on the film when `p` of the scroll is done. It reads the page at the top of the
 * window, and moves to the foot of it only near the end, so the clip it marks is the section on screen.
 */
function reached(film: Film, p: number) {
  const window = innerHeight / document.documentElement.scrollHeight;
  return film.long * (p * (1 - window) + p ** 3 * window);
}

/** How far right the clips lie then. It only ever falls as `p` grows */
const shift = (film: Film, width: number, p: number) =>
  EDGE + p * (width - EDGE * 2) - reached(film, p);

/** Past the end the strip gives less and less, so the end is felt and not hit */
const give = (past: number) => (past * 0.55 * PULL) / (PULL + 0.55 * Math.abs(past));

type Drag = {
  id: number;
  x: number;
  /** How much of the page was scrolled when it began, 0 to 1 */
  p: number;
  head: boolean;
  moved: boolean;
  /** Where the pointer was lately, for the speed it leaves at */
  trail: [time: number, x: number][];
};

export function PageTimeline() {
  const bar = useRef<HTMLDivElement>(null);
  const clips = useRef<HTMLDivElement>(null);
  const played = useRef<HTMLDivElement>(null);
  const tape = useRef<SVGSVGElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const over = useRef(0); // px the strip is pulled past its end
  const paint = useRef(() => {});
  const coast = useRef<(() => void) | null>(null); // stops the glide, while there is one
  const caught = useRef(0); // when a press last stopped it
  const [film, setFilm] = useState<Film | null>(null);
  const [on, setOn] = useState(false);
  const [now, setNow] = useState(0);
  const [rolling, setRolling] = useState(false);
  const theme = useTheme();

  // Measure the page, and again whenever its height or the width changes
  useEffect(() => {
    const node = bar.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let wait = 0;
    const later = () => {
      clearTimeout(wait);
      wait = window.setTimeout(() => {
        // A short window hides the strip, and then there is nothing to measure
        if (node.clientWidth) setFilm(measure(node.clientWidth, reduced.matches));
      }, 200);
    };
    const size = new ResizeObserver(later);
    size.observe(document.body);
    reduced.addEventListener("change", later);
    return () => {
      clearTimeout(wait);
      size.disconnect();
      reduced.removeEventListener("change", later);
    };
  }, []);

  /*
    Follow the scroll exactly, with no easing: a playhead that lags feels broken. Where it can, the browser
    moves the strip itself, on the scroll's own timeline, so it goes with the page frame for frame even
    while a script elsewhere keeps the page busy. A script moving it after each scroll is always a frame
    behind, and falls further behind whenever the page is busy.
  */
  useEffect(() => {
    const node = bar.current;
    if (!film || !node) return;
    let frame = 0;
    let rest = 0;
    let moving = false;
    const width = node.clientWidth;
    // Where each part sits when `p` of the scroll is done, before any pull past the end
    const place = (p: number) => {
      const x = EDGE + p * (width - EDGE * 2);
      const at = reached(film, p);
      // The played part is a window that ends at the playhead, with its sound held still inside it
      return { clips: x - at, head: x, played: x - width, tape: width - at };
    };
    const parts = [
      [clips.current, "clips"],
      [head.current, "head"],
      [played.current, "played"],
      [tape.current, "tape"],
    ] as const;
    const at = (to: number) => `translate3d(${to.toFixed(2)}px, 0, 0)`;
    const timeline =
      typeof ScrollTimeline === "function"
        ? new ScrollTimeline({ source: document.documentElement })
        : null;
    const runs = timeline
      ? parts.map(([el, part]) =>
          el?.animate(
            Array.from({ length: STEPS + 1 }, (_, i) => ({
              offset: i / STEPS,
              transform: at(place(i / STEPS)[part]),
            })),
            { timeline, fill: "both" },
          ),
        )
      : [];

    const draw = () => {
      frame = 0;
      const end = document.documentElement.scrollHeight - innerHeight;
      const p = end > 0 ? Math.min(1, Math.max(0, scrollY / end)) : 0;
      const spot = place(p);
      if (timeline) {
        // Only the pull past an end is left to the script: it happens under a finger, which is a script's anyway
        const pulled = over.current ? `${over.current.toFixed(2)}px 0` : "";
        for (const [el, part] of parts) if (el && part !== "tape") el.style.translate = pulled;
      } else {
        for (const [el, part] of parts)
          if (el) el.style.transform = at(spot[part] + (part === "tape" ? 0 : over.current));
      }
      // Dragged back to the start it stays until it is let go
      setOn(scrollY > SHOW || drag.current !== null || coast.current !== null);
      const now = reached(film, p);
      setNow(film.clips.filter((clip) => now >= clip.from - 0.5).length - 1);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(draw);
      // Once when it starts and once when it stops, not on every scroll event
      if (!moving) {
        moving = true;
        setRolling(true);
      }
      clearTimeout(rest);
      rest = window.setTimeout(() => {
        moving = false;
        setRolling(false);
      }, REST);
    };
    draw();
    paint.current = draw;
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      coast.current?.();
      cancelAnimationFrame(frame);
      clearTimeout(rest);
      for (const run of runs) run?.cancel();
      removeEventListener("scroll", onScroll);
    };
  }, [film]);

  /** Moves the page so that what was caught is `by` px from where it was. Returns how far past the end that is */
  const pull = (from: Drag, by: number) => {
    if (!film || !bar.current) return 0;
    const width = bar.current.clientWidth;
    const room = width - EDGE * 2;
    const raw = from.p + by / room;
    let p = Math.min(1, Math.max(0, raw));
    let past = (raw - p) * room;
    // Under reduced motion the clips stand still, so a drag anywhere moves the playhead
    if (!from.head && film.long > width) {
      const goal = shift(film, width, from.p) + by;
      let low = 0;
      let high = 1;
      for (let i = 0; i < 20; i++) {
        p = (low + high) / 2;
        if (shift(film, width, p) > goal) low = p;
        else high = p;
      }
      past = Math.max(0, goal - shift(film, width, 0)) + Math.min(0, goal - shift(film, width, 1));
    }
    const end = document.documentElement.scrollHeight - innerHeight;
    scrollTo({ top: p * end, behavior: "instant" });
    return past;
  };

  /** After a flick: the strip glides on at the speed it was let go, and springs back if it meets its end */
  const glide = (from: Drag, start: number, speed: number) => {
    let by = start;
    let v = speed;
    let last = performance.now();
    let frame = 0;
    // Any touch, wheel or key takes the page over at once
    const taken = ["pointerdown", "touchstart", "wheel", "keydown"];
    const stop = (event?: Event) => {
      if (event?.type === "pointerdown") caught.current = event.timeStamp;
      cancelAnimationFrame(frame);
      for (const name of taken) removeEventListener(name, stop, true);
      coast.current = null;
      over.current = 0;
      paint.current();
    };
    const step = (time: number) => {
      const ms = Math.min(34, Math.max(0, time - last));
      last = time;
      if (over.current) {
        // A critically damped spring, worked out exactly for the time that passed
        const push = v + SPRING * over.current;
        const fade = Math.exp(-SPRING * ms);
        const at = (over.current + push * ms) * fade;
        v = (v - SPRING * push * ms) * fade;
        over.current = at;
        if (Math.abs(at) < 0.3 && Math.abs(v) < 0.02) return stop();
        paint.current();
      } else {
        by += v * ms;
        v *= Math.exp(-ms / GLIDE);
        // What is left of the speed when it meets the end goes into the spring
        if (pull(from, by)) over.current = Math.sign(v) * 0.5;
        else if (Math.abs(v) < 0.02) return stop();
      }
      frame = requestAnimationFrame(step);
    };
    coast.current = stop;
    for (const name of taken) addEventListener(name, stop, { capture: true, passive: true });
    frame = requestAnimationFrame(step);
  };

  // Drag the clips and they stay under the finger. Drag the playhead and it does
  const onDown = (event: PointerEvent<HTMLDivElement>) => {
    // A second finger does not take the strip from the first
    if (event.button !== 0 || !event.isPrimary || drag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    // A page still on its way to a clip stops here too
    scrollTo({ top: scrollY, behavior: "instant" });
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      p: scrollY / (document.documentElement.scrollHeight - innerHeight),
      head: head.current?.contains(event.target as Node) ?? false,
      // Touching a strip that glides only stops it
      moved: caught.current === event.timeStamp,
      trail: [],
    };
  };
  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (event.pointerId !== from?.id) return;
    const by = event.clientX - from.x;
    if (!from.moved && Math.abs(by) < 4) return;
    from.moved = true;
    from.trail = [...from.trail.slice(-5), [event.timeStamp, event.clientX]];
    event.currentTarget.dataset.dragging = "";
    over.current = give(pull(from, by));
    paint.current();
  };
  const onUp = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current;
    if (!film || event.pointerId !== from?.id) return;
    drag.current = null;
    delete event.currentTarget.dataset.dragging;
    paint.current();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from.moved) {
      // The speed over the last moments. A finger that rested before it lifted has none
      const [end, to] = from.trail.at(-1) ?? [0, 0];
      const [start, x] = from.trail.find(([time]) => end - time < 100) ?? [0, 0];
      const speed = end > start && event.timeStamp - end < 100 ? (to - x) / (end - start) : 0;
      // The playhead stops where it is put. Only the strip has weight
      const free = !from.head && event.type === "pointerup";
      const v = !free ? 0 : Math.min(FASTEST, Math.max(-FASTEST, speed));
      if (!still && (over.current || Math.abs(v) > 0.1)) glide(from, event.clientX - from.x, v);
      else {
        over.current = 0;
        paint.current();
      }
      return;
    }
    if (from.head || event.type !== "pointerup") return;
    // A press that did not move goes to the clip under it
    const left = clips.current?.getBoundingClientRect().left ?? 0;
    const clip = film.clips.filter((clip) => event.clientX - left >= clip.from).at(-1);
    if (clip) scrollTo({ top: clip.top, behavior: still ? "instant" : "smooth" });
  };

  const playing = film?.clips[now];
  return (
    <div
      ref={bar}
      className="pt"
      data-on={(on && film !== null) || undefined}
      aria-hidden="true"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
    >
      {film && (
        <>
          <div ref={clips} className="pt__clips" style={{ width: film.long }}>
            {film.clips.map((clip, i) => (
              <div
                key={clip.name}
                className={`pt__clip${i === now ? " is-now" : ""}`}
                style={{ left: clip.from, width: clip.wide }}
              >
                <b>{clip.name}</b>
              </div>
            ))}
            <svg className="pt__sound" width={film.long} height={SOUND} aria-hidden="true">
              <path d={film.sound} />
            </svg>
            {playing && (
              <span className="pt__beam" style={{ left: playing.from, width: playing.wide }}>
                <BorderBeam
                  size="sm"
                  active={rolling && on}
                  colorVariant="mono"
                  theme={theme}
                  borderRadius={4}
                  duration={2.4}
                  css={LINE}
                >
                  <i />
                </BorderBeam>
              </span>
            )}
          </div>
          <div ref={played} className="pt__played">
            <svg
              ref={tape}
              className="pt__sound"
              width={film.long}
              height={SOUND}
              aria-hidden="true"
            >
              <path d={film.sound} />
            </svg>
          </div>
          <div ref={head} className="pt__head" />
        </>
      )}
    </div>
  );
}
