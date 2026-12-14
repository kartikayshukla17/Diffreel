/**
 * What the hero's, the footer's and the waitlist's pixels share: one even grid of squares with a thin
 * gap between them. A square says how strong the field is there by how opaque it is, never by its size.
 * The gap is a CSS mask (pixels.css), so a canvas still holds one real pixel per square.
 */
import "./pixels.css";

export const CELL = 8; // one square and its gap, in CSS pixels

const SIDE = 32;

/**
 * A little unevenness, 0 to 1 and spread evenly, so a fade breaks up instead of ending on a line.
 * Each value is pushed away from its neighbours', which keeps out both clumps and repeating patterns.
 */
const GRAIN = (() => {
  let seed = 7;
  const raw = Float32Array.from({ length: SIDE * SIDE }, () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  });
  const at = (x: number, y: number) => raw[((y + SIDE) % SIDE) * SIDE + ((x + SIDE) % SIDE)];
  const apart = Array.from(raw, (value, i) => {
    const x = i % SIDE;
    const y = Math.floor(i / SIDE);
    let around = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) around += at(x + dx, y + dy);
    return { i, value: value - (around - value) / 8 };
  });
  apart.sort((a, b) => a.value - b.value);
  const grain = new Float32Array(SIDE * SIDE);
  apart.forEach(({ i }, rank) => {
    grain[i] = rank / (SIDE * SIDE - 1);
  });
  return grain;
})();

export const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** How opaque the square at this column and row is, 0 to 255, when the field there is `level` strong */
export function shade(level: number, col: number, row: number) {
  const grain = GRAIN[(row % SIDE) * SIDE + (col % SIDE)];
  return clamp(level * 1.7 - grain * 0.5) * 255;
}

/** A theme colour as the canvas can use it: the element's own CSS `color`, as red, green and blue */
export function inkOf(el: Element) {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return [0, 0, 0];
  ctx.fillStyle = getComputedStyle(el).color;
  ctx.fillRect(0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
}
