import { useEffect, useRef } from "react";
import { CELL, clamp, inkOf, shade } from "./pixels";

/*
  The hero's pixels, rising once from the foot of a box, for a moment worth marking. Nothing is drawn
  after that. The box must be positioned, and keep its words above them.
*/

const ENTER = 1100;
const STEP = 1000 / 30;

export function PixelRise() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) return;
    const cols = Math.ceil(el.offsetWidth / CELL);
    const rows = Math.ceil(el.offsetHeight / CELL);
    if (!cols || !rows) return;
    el.width = cols;
    el.height = rows;
    el.style.width = `${cols * CELL}px`;
    el.style.height = `${rows * CELL}px`;
    const rgb = inkOf(el);
    const image = ctx.createImageData(cols, rows);

    const draw = (age: number) => {
      const grown = 1 - (1 - clamp(age / ENTER)) ** 3;
      for (let c = 0; c < cols; c++) {
        const across = (c + 0.5) / cols;
        const crest = 1 - (0.74 - 0.2 * Math.sin(across * 5.2 + 0.4)) * grown;
        const clump = 0.62 + 0.24 * Math.sin(across * 9 + 2.6) + 0.14 * Math.sin(across * 21);
        for (let r = 0; r < rows; r++) {
          const depth = clamp(((r + 0.5) / rows - crest) / (1.001 - crest));
          const level = depth * clump * 0.8;
          const p = (r * cols + c) * 4;
          image.data[p] = rgb[0];
          image.data[p + 1] = rgb[1];
          image.data[p + 2] = rgb[2];
          image.data[p + 3] = shade(level, c, r);
        }
      }
      ctx.putImageData(image, 0, 0);
    };

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return draw(ENTER);
    let frame = 0;
    let last = 0;
    const start = performance.now();
    const tick = (now: number) => {
      if (now - start < ENTER) frame = requestAnimationFrame(tick);
      else return draw(ENTER);
      if (now - last < STEP - 2) return;
      last = now;
      draw(now - start);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvas} className="pixels pixel-rise" />;
}
