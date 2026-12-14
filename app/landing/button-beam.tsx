import { BorderBeam } from "border-beam";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "./theme";

/*
  Light on a button's edge (border-beam, from Libraries.dev). Put it inside a .btn, before the words.

  It starts on the side the pointer came in from and follows it round. When the pointer rests it
  drifts on by itself. A finger gets it while pressing, the keyboard while a raised button has focus.
  With `on` it means "working" instead: it runs round on its own for as long as `on` is true.

  Use `outside` on a filled button. There it sits on a hairline just outside the edge (buttons.css),
  because light on the edge itself cannot be seen.
*/

// The package only spins. Here the angle is ours, and it keeps the package's fade
const STEERED = `
[data-beam="{id}"] { --beam-angle-{id}: var(--beam-turn, 0deg); }
[data-beam="{id}"][data-active] { animation: beam-fade-in-{id} .3s ease-out forwards; }
[data-beam="{id}"][data-fading] { animation: beam-fade-out-{id} .5s ease-out forwards; }`;

// One soft light in the palette's own colour. The package's looks all add fixed spots in other hues
const LINE = `
[data-beam="{id}"]:is([data-active], [data-fading])::after {
  background: conic-gradient(from var(--beam-angle-{id}), transparent 44%, color-mix(in oklab, var(--beam-line) 30%, transparent) 55%, var(--beam-line) 66.7%, color-mix(in oklab, var(--beam-line) 30%, transparent) 78%, transparent 89%);
  opacity: calc(var(--beam-opacity-{id}) * var(--beam-strength-line));
}`;

const BRIGHTEST = 240; // where the package draws the middle of the light, in degrees past its angle
const CATCH_UP = 160; // ms: how softly it follows the pointer
const REST = 600; // ms without movement before it drifts on
const LAP = 8000; // ms for one round while drifting

export function ButtonBeam({ on, outside }: { on?: boolean; outside?: boolean }) {
  const spot = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  const [used, setUsed] = useState(false);
  const { shown } = useTheme();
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

    const draw = () =>
      beam.style.setProperty("--beam-turn", `${(angle - BRIGHTEST).toFixed(1)}deg`);
    const step = (now: number) => {
      const passed = Math.min(now - last, 50);
      last = now;
      if (now - moved > REST) target += (passed / LAP) * 360;
      angle += (target - angle) * (1 - Math.exp(-passed / CATCH_UP));
      draw();
      frame = requestAnimationFrame(step);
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
    const onDown = (event: PointerEvent) => event.pointerType === "touch" && enter(event);
    // The focus ring already lies where the outside line would
    const onFocus = () => !outside && button.matches(":focus-visible") && start();

    button.addEventListener("pointerenter", onEnter);
    button.addEventListener("pointermove", aim);
    button.addEventListener("pointerdown", onDown);
    button.addEventListener("pointerleave", stop);
    button.addEventListener("pointercancel", stop);
    button.addEventListener("focus", onFocus);
    button.addEventListener("blur", stop);
    return () => {
      cancelAnimationFrame(frame);
      button.removeEventListener("pointerenter", onEnter);
      button.removeEventListener("pointermove", aim);
      button.removeEventListener("pointerdown", onDown);
      button.removeEventListener("pointerleave", stop);
      button.removeEventListener("pointercancel", stop);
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
          theme={shown}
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
