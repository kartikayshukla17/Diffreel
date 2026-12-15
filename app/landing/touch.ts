import { useSyncExternalStore } from "react";

/*
  A phone has no pointer to hover with, so what a mouse sets off on a computer runs there by itself, for
  as long as it is on screen. The hero's pause button stops all of it. It lives as an attribute on <html>,
  so the styles can read it too (buttons.css).
*/

const isPaused = () => document.documentElement.dataset.paused !== undefined;

function onPause(changed: () => void) {
  const root = new MutationObserver(changed);
  root.observe(document.documentElement, { attributeFilter: ["data-paused"] });
  return () => root.disconnect();
}

/** Whether the visitor has stopped everything that moves by itself, and the switch for it */
export function usePaused() {
  const paused = useSyncExternalStore(onPause, isPaused, () => false);
  return [paused, () => document.documentElement.toggleAttribute("data-paused")] as const;
}

/**
 * Runs `start` while nothing can hover, `on` is on screen, nobody has paused the page and motion is welcome.
 * What `start` returns stops it again.
 */
export function byItself(on: Element, start: () => () => void) {
  const touch = window.matchMedia("(hover: none)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let stop: (() => void) | null = null;
  const check = () => {
    const run = visible && touch.matches && !reduced.matches && !isPaused();
    if (run) stop ??= start();
    else {
      stop?.();
      stop = null;
    }
  };
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    check();
  });
  seen.observe(on);
  const unpause = onPause(check);
  touch.addEventListener("change", check);
  reduced.addEventListener("change", check);
  return () => {
    visible = false;
    check();
    seen.disconnect();
    unpause();
    touch.removeEventListener("change", check);
    reduced.removeEventListener("change", check);
  };
}

/**
 * Says where a finger is, in window pixels, and null when it lifts. It uses touch events because the
 * browser ends pointer events as soon as the finger starts to scroll. It never holds up the scroll.
 */
export function followFinger(on: HTMLElement, move: (at: { x: number; y: number } | null) => void) {
  const stop = new AbortController();
  const listen = { passive: true, signal: stop.signal };
  const onTouch = (event: TouchEvent) => {
    const finger = event.touches[0];
    move(finger ? { x: finger.clientX, y: finger.clientY } : null);
  };
  for (const name of ["touchstart", "touchmove", "touchend", "touchcancel"] as const)
    on.addEventListener(name, onTouch, listen);
  return () => stop.abort();
}

const WAIT = 1200; // ms: the page comes in first
const AFTER = 900; // ms from a finger lifting until it moves by itself again
const STEP = 1000 / 30;

/**
 * Stands in for a pointer: `move` gets where `path` is at this moment, as fractions of the element, and
 * null when it stops. Time is the page's own, so two that share a path stay together. A finger takes over.
 */
export function wander(
  on: HTMLElement,
  path: (ms: number) => { x: number; y: number },
  move: (at: { x: number; y: number } | null) => void,
) {
  let quiet = WAIT;
  const unfollow = followFinger(on, (finger) => {
    quiet = finger ? Number.POSITIVE_INFINITY : performance.now() + AFTER;
  });
  const unrun = byItself(on, () => {
    let frame = 0;
    let last = 0;
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      if (now < quiet || now - last < STEP - 2) return;
      last = now;
      move(path(now - WAIT));
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      move(null);
    };
  });
  return () => {
    unfollow();
    unrun();
  };
}

/** Slowly across the hero and back, 16 s, going up and down a little on the way */
export const acrossHero = (ms: number) => ({
  x: 0.5 - 0.6 * Math.cos(ms / 2600),
  y: 0.28 + 0.2 * Math.sin(ms / 4100),
});
