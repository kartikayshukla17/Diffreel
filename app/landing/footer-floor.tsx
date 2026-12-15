import { useEffect, useRef } from "react";
import { CELL, clamp, inkOf, shade } from "./pixels";
import { useTheme } from "./theme";
import { followFinger, wander } from "./touch";

/*
  The floor of the page: the name, standing in the hero's pixels. The letters are plain solid type. The
  squares lie behind them and keep clear of every letter, the way they go round the words in the hero.
  They rise once, the first time they are seen, and a wave runs through the name with them.

  The letters are half sunk in the ground. Near the pointer or a finger they rise out of it, each on its own spring. A
  press pushes the nearest one down, and letting go, or a tap, sends a wave through the letters and the
  squares. On touch something like a pointer goes along the name by itself, until the page is paused.
*/

const NEAR = 0; // squares kept empty next to a letter
const SOFT = 1.5; // and how many it takes them to come back
const REACH = 72; // the pointer's circle
const STEP = 1000 / 30;
const ENTER = 1100;

const NAME = [..."Diffreel"];
// A letter's height and reach, as fractions of the type size
const LIFT = 0.07;
const PUSH = -0.035;
const MOST = 0.12; // the room above the letters, so a quick run of presses cannot cut their tops
const WIDE = 0.34; // how far along the name the pointer is felt
const STIFF = 190;
const DAMP = 19;
// The wave a press sends out, in CSS pixels and milliseconds
const SPEED = 0.75;
const BAND = 56;
const LIFE = 1100;
const KICK = 1.35; // how hard it knocks a letter up as it passes, in type sizes a second

/** Along the name and back, 15 s */
const ALONG = (ms: number) => ({ x: 0.5 - 0.5 * Math.cos(ms / 2400), y: 0.8 });

type Wave = { x: number; y: number; age: number; strength: number; hit: Set<number> };

export function FooterFloor() {
  const root = useRef<HTMLDivElement>(null);
  const refresh = useRef<() => void>(() => {});
  const theme = useTheme();

  useEffect(() => {
    const floor = root.current;
    const canvas = floor?.querySelector("canvas");
    const word = floor?.querySelector<HTMLElement>(".floor__word");
    const ctx = canvas?.getContext("2d");
    if (!floor || !canvas || !word || !ctx) return;

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cell = CELL;
    let cols = 0;
    let rows = 0;
    let room = new Float32Array(0); // 0 beside a letter, 1 away from it
    let heat = new Float32Array(0); // what the pointer left behind
    let image = ctx.createImageData(1, 1);
    let rgb = [0, 0, 0];
    let pointer: { x: number; y: number } | null = null;
    let moved = 0; // when the pointer last did
    let visible = false;
    let frame = 0;
    let last = 0;
    let age = reduced.matches ? ENTER : 0;
    const spans = [...word.querySelectorAll<HTMLElement>(".floor__letter")];
    const springs = spans.map(() => ({ at: 0, speed: 0 })); // up is positive, in type sizes
    let middles: number[] = []; // each letter's centre, from the floor's left edge
    let owner = new Uint8Array(0); // the letter nearest to each column of squares
    let size = 0; // the type size, in CSS pixels
    let top = 0; // where the letters start, from the floor's top edge
    let pressed = -1;
    let waves: Wave[] = [];
    let before = 0;

    const nearest = (x: number) =>
      middles.reduce((best, m, i) => (Math.abs(m - x) < Math.abs(middles[best] - x) ? i : best), 0);

    /** Which squares the letters touch, from the same text drawn one pixel per square */
    const letters = () => {
      const box = floor.getBoundingClientRect();
      const small = document.createElement("canvas");
      small.width = cols;
      small.height = rows;
      const pen = small.getContext("2d", { willReadFrequently: true });
      const touched = new Uint8Array(cols * rows);
      if (!pen) return touched;
      const style = getComputedStyle(word);
      const at = word.getBoundingClientRect();
      pen.scale(1 / cell, 1 / cell);
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      size = Number.parseFloat(style.fontSize);
      top = at.bottom - box.top - size * 0.73;
      middles = spans.map((span) => {
        const { left, width } = span.getBoundingClientRect();
        pen.fillText(span.textContent ?? "", left - box.left, at.bottom - box.top);
        return left - box.left + width / 2;
      });
      for (let c = 0; c < cols; c++) owner[c] = nearest((c + 0.5) * cell);
      const { data } = pen.getImageData(0, 0, cols, rows);
      for (let i = 0; i < touched.length; i++) touched[i] = data[i * 4 + 3] > 8 ? 1 : 0;
      return touched;
    };

    const measure = () => {
      const box = floor.getBoundingClientRect();
      if (!box.width || !box.height) return;
      cell = box.width < 640 ? CELL / 2 : CELL; // a phone's letters leave less room between them
      cols = Math.ceil(box.width / cell);
      rows = Math.ceil(box.height / cell);
      canvas.style.setProperty("--cell", `${cell}px`);
      canvas.width = cols;
      canvas.height = rows;
      canvas.style.width = `${cols * cell}px`;
      canvas.style.height = `${rows * cell}px`;
      image = ctx.createImageData(cols, rows);
      heat = new Float32Array(cols * rows);
      owner = new Uint8Array(cols);
      room = new Float32Array(cols * rows).fill(1);
      const touched = letters();
      const far = Math.ceil(NEAR + SOFT);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (!touched[r * cols + c]) continue;
          for (let y = Math.max(0, r - far); y <= Math.min(rows - 1, r + far); y++) {
            for (let x = Math.max(0, c - far); x <= Math.min(cols - 1, c + far); x++) {
              const away = clamp((Math.hypot(x - c, y - r) - NEAR) / SOFT);
              room[y * cols + x] = Math.min(room[y * cols + x], away);
            }
          }
        }
      }
    };

    const draw = () => {
      if (!cols || !rows) return;
      const grown = 1 - (1 - clamp(age / ENTER)) ** 3;
      for (let c = 0; c < cols; c++) {
        const across = (c + 0.5) / cols;
        // A long rolling crest, the hero's lower ridge again, broken into uneven clumps
        const crest = 1 - (0.62 + 0.2 * Math.sin(across * 6.4 + 0.9)) * grown;
        const clump =
          0.76 + 0.16 * Math.sin(across * 11 + 0.6) + 0.08 * Math.sin(across * 27 + 2.1);
        // The clear space goes up and down with its letter
        const shift = ((springs[owner[c]]?.at ?? 0) * size) / cell;
        const whole = Math.floor(shift);
        const part = shift - whole;
        const free = (r: number) => room[Math.min(rows - 1, Math.max(0, r)) * cols + c];
        for (let r = 0; r < rows; r++) {
          const i = r * cols + c;
          const depth = clamp(((r + 0.5) / rows - crest) / (1.001 - crest));
          const tone = depth * clump * 0.72;
          const level =
            Math.max(tone, heat[i] * 0.8) *
            (free(r + whole) * (1 - part) + free(r + whole + 1) * part);
          const p = i * 4;
          image.data[p] = rgb[0];
          image.data[p + 1] = rgb[1];
          image.data[p + 2] = rgb[2];
          image.data[p + 3] = shade(level, c, r);
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const sleep = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    /** One step for every letter. Says whether any of them still moves */
    const spring = (ms: number) => {
      let moving = false;
      for (const wave of waves) {
        wave.age += ms;
        middles.forEach((m, i) => {
          if (wave.hit.has(i) || Math.abs(m - wave.x) > wave.age * SPEED) return;
          wave.hit.add(i);
          springs[i].speed += KICK * wave.strength * (1 - wave.age / LIFE / 1.6);
        });
      }
      waves = waves.filter((wave) => wave.age < LIFE);
      // Felt fully on the name, and less and less above it
      const near = pointer ? clamp(1 - (top - pointer.y) / (size * 0.4)) : 0;
      // Small steps, so a slow frame cannot throw a letter
      const steps = Math.max(1, Math.ceil(ms / 8));
      const dt = ms / steps / 1000;
      springs.forEach((s, i) => {
        const off = pointer ? (middles[i] - pointer.x) / (size * WIDE) : 0;
        const goal = i === pressed ? PUSH : near * LIFT * Math.exp((-off * off) / 2);
        for (let n = 0; n < steps; n++) {
          s.speed += ((goal - s.at) * STIFF - s.speed * DAMP) * dt;
          s.at = Math.min(MOST, s.at + s.speed * dt);
          if (s.at === MOST) s.speed = Math.min(0, s.speed);
        }
        if (Math.abs(s.speed) < 0.002 && Math.abs(goal - s.at) < 0.0003) {
          s.at = goal;
          s.speed = 0;
        } else moving = true;
        spans[i].style.transform = s.at ? `translateY(${(-s.at * size).toFixed(2)}px)` : "";
      });
      return moving || waves.length > 0;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const moving = spring(Math.min(50, now - before));
      before = now;
      const gone = now - last;
      if (gone < STEP - 2) return;
      const dt = Math.min(100, gone);
      last = now;
      age += dt;
      let warm = false;
      const cool = Math.exp(-dt / 420);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          let h = heat[i] * cool;
          if (pointer) {
            const d = Math.hypot((c + 0.5) * cell - pointer.x, (r + 0.5) * cell - pointer.y);
            if (d < REACH) h = Math.max(h, (1 - d / REACH) ** 0.8);
          }
          for (const wave of waves) {
            const d = Math.hypot((c + 0.5) * cell - wave.x, (r + 0.5) * cell - wave.y);
            const on = 1 - Math.abs(d - wave.age * SPEED) / BAND;
            if (on > 0) h = Math.max(h, on * wave.strength * (1 - wave.age / LIFE));
          }
          heat[i] = h < 0.01 ? 0 : h;
          if (heat[i]) warm = true;
        }
      }
      draw();
      // A pointer that rests keeps its light without redrawing
      const resting = !warm || (pointer && now - moved > 600);
      if (age > ENTER && resting && !moving) sleep();
    };
    const wake = () => {
      if (frame || !visible || reduced.matches) return;
      last = performance.now();
      before = last;
      frame = requestAnimationFrame(tick);
    };

    refresh.current = () => {
      rgb = inkOf(canvas);
      draw();
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !fine.matches || reduced.matches) return;
      const box = floor.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      moved = performance.now();
      wake();
    };
    const onLeave = () => {
      pointer = null;
      pressed = -1;
      wake();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.button || reduced.matches) return;
      const box = floor.getBoundingClientRect();
      if (event.clientY - box.top < top - LIFT * size) return; // above the name there is nothing to push
      pressed = nearest(event.clientX - box.left);
      wake();
    };
    const onUp = () => {
      pressed = -1;
      wake();
    };
    const send = (x: number, y: number, strength: number) => {
      // Three at once is plenty, however fast someone taps
      waves = [...waves.slice(-2), { x, y, age: 0, strength, hit: new Set() }];
      wake();
    };
    // A click and not a press, so a finger that scrolls past sends nothing
    const onClick = (event: MouseEvent) => {
      if (reduced.matches) return;
      const box = floor.getBoundingClientRect();
      send(event.clientX - box.left, event.clientY - box.top, 1);
    };
    const onMotion = () => {
      if (!reduced.matches) return;
      sleep();
      heat.fill(0);
      age = ENTER;
      waves = [];
      springs.forEach((s, i) => {
        s.at = 0;
        s.speed = 0;
        spans[i].style.transform = "";
      });
      draw();
    };

    const resized = new ResizeObserver(() => {
      measure();
      refresh.current();
    });
    resized.observe(floor);
    document.fonts.ready.then(() => {
      if (!floor.isConnected) return;
      measure();
      refresh.current();
    });
    const seen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (!visible) return sleep();
        wake();
        // The first time, a small wave from the left says the name can move
        if (!age && !reduced.matches) send(0, floor.clientHeight, 1);
      },
      { threshold: 0.35 },
    );
    seen.observe(word);
    const unfollow = followFinger(floor, (finger) => {
      const box = floor.getBoundingClientRect();
      pointer =
        finger && !reduced.matches ? { x: finger.x - box.left, y: finger.y - box.top } : null;
      moved = performance.now();
      wake();
    });
    const unwander = wander(floor, ALONG, (at) => {
      pointer = at && { x: at.x * floor.clientWidth, y: at.y * floor.clientHeight };
      moved = performance.now();
      wake();
    });
    floor.addEventListener("pointermove", onMove, { passive: true });
    floor.addEventListener("pointerleave", onLeave);
    floor.addEventListener("pointerdown", onDown);
    floor.addEventListener("pointerup", onUp);
    floor.addEventListener("pointercancel", onUp);
    floor.addEventListener("click", onClick);
    reduced.addEventListener("change", onMotion);
    return () => {
      sleep();
      resized.disconnect();
      seen.disconnect();
      unfollow();
      unwander();
      floor.removeEventListener("pointermove", onMove);
      floor.removeEventListener("pointerleave", onLeave);
      floor.removeEventListener("pointerdown", onDown);
      floor.removeEventListener("pointerup", onUp);
      floor.removeEventListener("pointercancel", onUp);
      floor.removeEventListener("click", onClick);
      reduced.removeEventListener("change", onMotion);
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new theme means a new colour to read
  useEffect(() => refresh.current(), [theme]);

  return (
    <div ref={root} className="floor" aria-hidden="true">
      <canvas className="pixels floor__pixels" />
      <div className="wrap">
        <p className="floor__word">
          {NAME.map((letter, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the name's letters never change
            <span key={i} className="floor__letter">
              {letter}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
