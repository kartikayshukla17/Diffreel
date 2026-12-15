import { useEffect, useRef, useState } from "react";
import { BorderBeam } from "./border-beam";
import { useTheme } from "./theme";
import { byItself } from "./touch";

/*
  Light on a button's edge (border-beam, from Libraries.dev). Put it inside a .btn, before the words.

  It starts on the side the pointer came in from and follows it round. When the pointer rests it
  drifts on by itself. Where nothing can hover it drifts the whole time the button is on screen, and
  comes to a finger that presses. The keyboard gets it while a raised button has focus.
  With `on` it means "working" instead: it runs round on its own for as long as `on` is true.

  Use `outside` on a filled button. There it sits on a hairline just outside the edge (buttons.css),
  because light on the edge itself cannot be seen.
*/

// The package only spins. Here the angle is ours, and it keeps the package's fade
const STEERED = `
[data-beam="{id}"] { --beam-angle-{id}: var(--beam-turn, 0deg); }
[data-beam="{id}"][data-active] { animation: beam-fade-in-{id} .3s ease-out forwards; }
[data-beam="{id}"][data-fading] { animation: beam-fade-out-{id} .5s ease-out forwards; }`;

// One soft light in the page's tint. The package's looks all add fixed spots in other hues
export const LINE = `
[data-beam="{id}"]:is([data-active], [data-fading])::after {
  background: conic-gradient(from var(--beam-angle-{id}), transparent 44%, color-mix(in oklab, var(--beam-line) 30%, transparent) 55%, var(--beam-line) 66.7%, color-mix(in oklab, var(--beam-line) 30%, transparent) 78%, transparent 89%);
  opacity: calc(var(--beam-opacity-{id}) * var(--beam-strength-line));
}`;

const BRIGHTEST = 240; // where the package draws the middle of the light, in degrees past its angle
const CATCH_UP = 160; // ms: how softly it follows the pointer
const REST = 600; // ms without movement before it drifts on
const LAP = 8000; // ms for one round while drifting
const SLOW = 1000 / 20; // ms from one drawing to the next while it drifts alone: it moves 2px a time
const AFTER = 600; // ms it stays after a finger lifts, so a quick tap is seen too

export function ButtonBeam({ on, outside }: { on?: boolean; outside?: boolean }) {
  const spot = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  const [used, setUsed] = useState(false);
  const theme = useTheme();
  const working = on !== undefined;
  const active = on ?? near;

  useEffect(() => {
    const beam = spot.current;
    const button = beam?.closest<HTMLElement>(".btn");
    if (!beam || !button || working) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let last = 0;
    let moved = 0;
    let angle = 90;
    let target = 90;

    let wait = 0;
    let alone = false; // on touch it runs without being asked

    const draw = () =>
      beam.style.setProperty("--beam-turn", `${(angle - BRIGHTEST).toFixed(1)}deg`);
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      // It can be on screen for the whole visit, so alone it is drawn no more often than it needs
      if (alone && now - moved > REST && now - last < SLOW - 2) return;
      const passed = Math.min(now - last, 80);
      last = now;
      if (now - moved > REST) target += (passed / LAP) * 360;
      angle += (target - angle) * (1 - Math.exp(-passed / CATCH_UP));
      draw();
    };
    const aim = (event: PointerEvent) => {
      const box = button.getBoundingClientRect();
      const x = event.clientX - box.left - box.width / 2;
      const y = event.clientY - box.top - box.height / 2;
      moved = performance.now();
      if (Math.hypot(x, y) < 6) return; // dead centre points nowhere
      const to = (Math.atan2(x, -y) * 180) / Math.PI;
      target = angle + ((((to - angle) % 360) + 540) % 360) - 180; // the short way round
    };
    const start = () => {
      if (frame || still.matches) return;
      last = performance.now();
      draw();
      frame = requestAnimationFrame(step);
      setNear(true);
    };
    const stop = () => {
      clearTimeout(wait);
      if (alone) return;
      cancelAnimationFrame(frame);
      frame = 0;
      setNear(false);
    };
    const enter = (event: PointerEvent) => {
      if (!frame) {
        angle = target;
        aim(event);
        angle = target;
      }
      start();
    };
    const onEnter = (event: PointerEvent) => event.pointerType !== "touch" && enter(event);
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      stop();
      if (frame) aim(event);
      else enter(event);
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return stop();
      clearTimeout(wait);
      wait = window.setTimeout(stop, AFTER);
    };
    // Watching the beam and not the button: on a phone a text link has no beam to run
    const unrun = byItself(beam, () => {
      alone = true;
      start();
      return () => {
        alone = false;
        stop();
      };
    });
    // The focus ring already lies where the outside line would
    const onFocus = () => !outside && button.matches(":focus-visible") && start();

    button.addEventListener("pointerenter", onEnter);
    button.addEventListener("pointermove", aim);
    button.addEventListener("pointerdown", onDown);
    button.addEventListener("pointerleave", onLeave);
    button.addEventListener("pointercancel", onLeave);
    button.addEventListener("focus", onFocus);
    button.addEventListener("blur", stop);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(wait);
      unrun();
      button.removeEventListener("pointerenter", onEnter);
      button.removeEventListener("pointermove", aim);
      button.removeEventListener("pointerdown", onDown);
      button.removeEventListener("pointerleave", onLeave);
      button.removeEventListener("pointercancel", onLeave);
      button.removeEventListener("focus", onFocus);
      button.removeEventListener("blur", stop);
    };
  }, [working, outside]);

  // Nothing is drawn until the first time it is needed
  useEffect(() => {
    if (active) setUsed(true);
  }, [active]);

  return (
    <span ref={spot} className="btn__beam" data-outside={outside || undefined} aria-hidden="true">
      {used && (
        <BorderBeam
          size="sm"
          active={active}
          colorVariant="mono"
          theme={theme}
          borderRadius={outside ? 18 : 14}
          duration={2.4}
          css={working ? LINE : STEERED + LINE}
        >
          <i />
        </BorderBeam>
      )}
    </span>
  );
}
