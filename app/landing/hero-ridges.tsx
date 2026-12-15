import { useEffect, useRef } from "react";
import { HeroPixels } from "./hero-pixels";
import { acrossHero, followFinger, wander } from "./touch";

/*
  The hero's ground: two ridges that split the sky wash into three bands. The shapes come from a hand
  sketch. Each ridge leans a little towards the pointer or the finger and settles back when it leaves.
  On touch they keep leaning by themselves, after a slow light that crosses the hero. Nothing moves under
  reduced motion. The pixels on the crests are in hero-pixels.tsx.
*/

// Only the tops and bottoms of the sketch's waves, as fractions of the hero's width and height. The ends
// sit outside the hero, so a ridge is still sloping where it meets the edge.
const UPPER: [number, number][] = [
  [-0.12, 0.23],
  [0.27, 0.12],
  [0.58, 0.18],
  [0.87, 0.12],
  [1.15, 0.18],
];
const LOWER: [number, number][] = [
  [-0.14, 0.61],
  [0.12, 0.655],
  [0.38, 0.575],
  [0.62, 0.625],
  [1.12, 0.53],
];

const SAMPLES = 64;
const REACH_X = 0.15; // how wide a bend is
const REACH_Y = 0.16; // how near the pointer has to be
const PULL = 0.36;
const PULL_TOUCH = 0.24; // gentler, because on a phone a ridge fills the screen

/** One rolling line through the points: each slope eases in and out, then the joins are softened. */
function sample(points: [number, number][]) {
  const at = (x: number) => {
    const i = points.findIndex((p) => p[0] >= x);
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    return y0 + ((y1 - y0) * (1 - Math.cos((Math.PI * (x - x0)) / (x1 - x0)))) / 2;
  };
  return Array.from({ length: SAMPLES + 1 }, (_, i) => {
    let sum = 0;
    let weight = 0;
    for (let k = -8; k <= 8; k++) {
      const w = Math.exp(-(k * k) / 32);
      sum += w * at(i / SAMPLES + k * 0.01);
      weight += w;
    }
    return sum / weight;
  });
}

const RIDGES = [sample(UPPER), sample(LOWER)];

/** A smooth line through the samples, in a 1000 by 1000 box stretched over the hero. */
function line(ys: number[]) {
  const step = 1000 / SAMPLES;
  const y = (i: number) => ys[Math.min(SAMPLES, Math.max(0, i))] * 1000;
  let d = `M0 ${y(0).toFixed(1)}`;
  for (let i = 0; i < SAMPLES; i++) {
    const x = i * step;
    const c1 = y(i) + (y(i + 1) - y(i - 1)) / 6;
    const c2 = y(i + 1) - (y(i + 2) - y(i)) / 6;
    d += `C${(x + step / 3).toFixed(1)} ${c1.toFixed(1)} ${(x + (step * 2) / 3).toFixed(1)} ${c2.toFixed(1)} ${(x + step).toFixed(1)} ${y(i + 1).toFixed(1)}`;
  }
  return d;
}
/** Everything under the ridge. */
const band = (ys: number[]) => `${line(ys)}V1000H0Z`;

export function HeroRidges({ paused }: { paused: boolean }) {
  const svg = useRef<SVGSVGElement>(null);
  // Where the ridges are now, bends included, so the pixels ride on them
  const crests = useRef([...RIDGES]);

  useEffect(() => {
    const root = svg.current;
    const hero = root?.closest<HTMLElement>(".hero");
    if (!root || !hero) return;

    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const bands = [...root.querySelectorAll<SVGPathElement>("[data-band]")];
    const state = RIDGES.map((ys) => ({
      offset: new Float64Array(ys.length),
      speed: new Float64Array(ys.length),
    }));
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let last = 0;
    const pull = fine.matches ? PULL : PULL_TOUCH;

    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      let moving = false;
      RIDGES.forEach((ys, r) => {
        const { offset, speed } = state[r];
        // The lower ridge is heavier, so the two never move as one
        const stiffness = r === 0 ? 70 : 48;
        const damping = r === 0 ? 13 : 12;
        for (let i = 0; i < ys.length; i++) {
          let target = 0;
          if (pointer) {
            const dx = (i / SAMPLES - pointer.x) / REACH_X;
            const dy = pointer.y - ys[i];
            target = dy * pull * Math.exp(-(dx * dx) / 2 - (dy * dy) / (2 * REACH_Y * REACH_Y));
          }
          speed[i] += ((target - offset[i]) * stiffness - speed[i] * damping) * dt;
          offset[i] += speed[i] * dt;
          if (Math.abs(speed[i]) > 0.0005 || Math.abs(target - offset[i]) > 0.0002) moving = true;
        }
        const now = ys.map((y, i) => y + offset[i]);
        bands[r].setAttribute("d", band(now));
        crests.current[r] = now;
      });
      frame = moving ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !fine.matches || reduced.matches) return;
      const box = root.getBoundingClientRect();
      pointer = {
        x: (event.clientX - box.left) / box.width,
        y: (event.clientY - box.top) / box.height,
      };
      wake();
    };
    const onLeave = () => {
      if (!pointer) return;
      pointer = null;
      wake();
    };

    const lean = (at: typeof pointer) => {
      pointer = reduced.matches ? null : at;
      wake();
    };
    const unfollow = followFinger(hero, (finger) => {
      const box = root.getBoundingClientRect();
      lean(
        finger && { x: (finger.x - box.left) / box.width, y: (finger.y - box.top) / box.height },
      );
    });
    const unwander = wander(hero, acrossHero, lean);

    hero.addEventListener("pointermove", onMove, { passive: true });
    hero.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      unfollow();
      unwander();
      hero.removeEventListener("pointermove", onMove);
      hero.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div className="hero-ridges" aria-hidden="true">
      {/* biome-ignore lint/a11y/noSvgWithoutTitle: decoration, hidden with its parent */}
      <svg ref={svg} viewBox="0 0 1000 1000" preserveAspectRatio="none">
        <defs>
          <linearGradient
            id="ridge-upper"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="120"
            x2="0"
            y2="600"
          >
            <stop offset="0" className="ridge-sky" />
            <stop offset="1" className="ridge-plain" />
          </linearGradient>
          <linearGradient
            id="ridge-lower"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="1000"
            x2="1000"
            y2="540"
          >
            <stop offset="0" className="ridge-sky" />
            <stop offset="1" className="ridge-haze" />
          </linearGradient>
        </defs>
        <path data-band="" d={band(RIDGES[0])} fill="url(#ridge-upper)" />
        <path data-band="" d={band(RIDGES[1])} fill="url(#ridge-lower)" />
      </svg>
      <HeroPixels crests={crests} paused={paused} />
    </div>
  );
}
