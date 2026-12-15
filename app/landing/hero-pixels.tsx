import { type RefObject, useEffect, useRef } from "react";
import { CELL, clamp, inkOf, shade } from "./pixels";
import { useTheme } from "./theme";
import { acrossHero, followFinger, wander } from "./touch";

/*
  The crests of the hero's two ridges break up into pixels, and more rise from its foot. They go round
  every line of words, so no text ever sits on one. A slow light travels along them, and they
  light up under the pointer or the finger. On touch a light also wanders over them by itself (touch.ts). The canvas holds one real pixel per square and CSS enlarges it, so a whole
  frame is a few thousand bytes. The colour is the canvas's own CSS `color`, so it follows the theme.
*/

const ABOVE = 150; // how far the squares rise off a crest
const BELOW = 70; // how far they sink into the slope
const FOOT = 190; // how far they rise from the foot of the hero
const CLEAR = 16; // kept empty around each line of words
const SOFT = 64; // and how gently the squares come back after that
const REACH = 72; // the pointer's circle
const STEP = 1000 / 30;
const ENTER = 1100;

type Props = {
  /** Each ridge's height from left to right, as fractions of the ground. The ridges update it. */
  crests: RefObject<ArrayLike<number>[]>;
  paused: boolean;
};

export function HeroPixels({ crests, paused }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stopped = useRef(paused);
  const refresh = useRef<() => void>(() => {});
  const theme = useTheme();

  useEffect(() => {
    const el = canvas.current;
    const ground = el?.parentElement;
    const hero = el?.closest<HTMLElement>(".hero");
    const words = hero?.querySelector<HTMLElement>(".hero__text");
    const ctx = el?.getContext("2d");
    if (!el || !ground || !hero || !words || !ctx) return;

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let cols = 0;
    let rows = 0;
    let room = new Float32Array(0); // 0 behind the words, 1 away from them
    let heat = new Float32Array(0); // what the pointer left behind
    let image = ctx.createImageData(1, 1);
    let rgb = [0, 0, 0];
    let pointer: { x: number; y: number } | null = null;
    let visible = true;
    let frame = 0;
    let last = 0;
    let time = 0; // the light's own clock: it stops with the pause button
    let age = reduced.matches ? ENTER : 0;

    const measure = () => {
      const box = ground.getBoundingClientRect();
      // Each line on its own, so the squares can use the space beside a short one
      const lines: DOMRect[] = [];
      for (const part of words.querySelectorAll("h1, p, .btn, .works > *")) {
        if (!part.matches("h1, p")) {
          lines.push(part.getBoundingClientRect());
          continue;
        }
        const range = document.createRange();
        range.selectNodeContents(part);
        lines.push(...range.getClientRects());
      }
      // A hidden hero has no size, and a canvas cannot be empty
      if (!box.width || !box.height) return;
      cols = Math.ceil(box.width / CELL);
      rows = Math.ceil(box.height / CELL);
      el.width = cols;
      el.height = rows;
      el.style.width = `${cols * CELL}px`;
      el.style.height = `${rows * CELL}px`;
      image = ctx.createImageData(cols, rows);
      room = new Float32Array(cols * rows);
      heat = new Float32Array(cols * rows);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = box.left + (c + 0.5) * CELL;
          const y = box.top + (r + 0.5) * CELL;
          let away = CLEAR + SOFT;
          for (const text of lines) {
            const dx = Math.max(text.left - x, 0, x - text.right);
            const dy = Math.max(text.top - y, 0, y - text.bottom);
            away = Math.min(away, Math.hypot(dx, dy));
          }
          const free = clamp((away - CLEAR) / SOFT);
          room[r * cols + c] = free * free * (3 - 2 * free);
        }
      }
    };

    const draw = () => {
      const grown = 1 - (1 - clamp(age / ENTER)) ** 3;
      const height = rows * CELL;
      for (let c = 0; c < cols; c++) {
        const across = (c + 0.5) / cols;
        // Broad, uneven clumps along the wave, so it never reads as a border
        const clump =
          0.76 + 0.16 * Math.sin(across * 11 + 0.6) + 0.08 * Math.sin(across * 27 + 2.1);
        const light = 0.5 + 0.5 * Math.sin(across * 8 - time * 0.00075);
        const tops = crests.current.map((ys) => {
          const at = across * (ys.length - 1);
          const i = Math.min(ys.length - 2, Math.floor(at));
          return (ys[i] + (ys[i + 1] - ys[i]) * (at - i)) * height;
        });
        for (let r = 0; r < rows; r++) {
          const i = r * cols + c;
          const y = (r + 0.5) * CELL;
          const foot = 1 - (height - y) / (FOOT * grown + 1);
          let tone = foot > 0 ? foot * foot : 0;
          for (const top of tops) {
            const off = top - y;
            const near = off > 0 ? 1 - off / (ABOVE * grown + 1) : 1 + off / BELOW;
            if (near > 0) tone = Math.max(tone, near * near);
          }
          tone = tone * clump * (0.6 + 0.4 * light) * grown;
          const level = Math.max(tone, heat[i] * 0.85) * room[i];
          const p = i * 4;
          image.data[p] = rgb[0];
          image.data[p + 1] = rgb[1];
          image.data[p + 2] = rgb[2];
          image.data[p + 3] = shade(level, c, r);
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const gone = now - last;
      if (gone < STEP - 2) return;
      const dt = Math.min(100, gone);
      last = now;
      age += dt;
      if (!stopped.current) time += dt;
      let warm = false;
      const cool = Math.exp(-dt / 420);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          let h = heat[i] * cool;
          if (pointer) {
            const d = Math.hypot((c + 0.5) * CELL - pointer.x, (r + 0.5) * CELL - pointer.y);
            if (d < REACH) h = Math.max(h, (1 - d / REACH) ** 0.8);
          }
          heat[i] = h < 0.01 ? 0 : h;
          if (heat[i]) warm = true;
        }
      }
      draw();
      if (stopped.current && !warm && age > ENTER) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    };
    const wake = () => {
      if (frame || !visible || reduced.matches) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const sleep = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    refresh.current = () => {
      rgb = inkOf(el);
      draw();
      wake();
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !fine.matches || reduced.matches) return;
      const box = ground.getBoundingClientRect();
      pointer = { x: event.clientX - box.left, y: event.clientY - box.top };
      wake();
    };
    const onLeave = () => {
      pointer = null;
    };
    const onMotion = () => {
      if (!reduced.matches) return wake();
      sleep();
      heat.fill(0);
      age = ENTER;
      draw();
    };

    const size = new ResizeObserver(() => {
      measure();
      refresh.current();
    });
    size.observe(ground);
    size.observe(words);
    document.fonts.ready.then(() => {
      if (!el.isConnected) return;
      measure();
      refresh.current();
    });
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else sleep();
    });
    seen.observe(hero);
    const light = (at: typeof pointer) => {
      pointer = reduced.matches ? null : at;
      wake();
    };
    const unfollow = followFinger(hero, (finger) => {
      const box = ground.getBoundingClientRect();
      light(finger && { x: finger.x - box.left, y: finger.y - box.top });
    });
    const unwander = wander(hero, acrossHero, (at) =>
      light(at && { x: at.x * cols * CELL, y: at.y * rows * CELL }),
    );
    hero.addEventListener("pointermove", onMove, { passive: true });
    hero.addEventListener("pointerleave", onLeave);
    reduced.addEventListener("change", onMotion);
    return () => {
      sleep();
      size.disconnect();
      seen.disconnect();
      unfollow();
      unwander();
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
      reduced.removeEventListener("change", onMotion);
    };
  }, [crests]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new theme means a new ink to read
  useEffect(() => {
    stopped.current = paused;
    refresh.current();
  }, [paused, theme]);

  return <canvas ref={canvas} className="pixels hero-pixels" />;
}
