import { useEffect } from "react";

const LIGHTS = ".btn, .theme-btn, .nav__toggle";
// What lights up under a mouse. A finger gets the same look while it presses: [data-lit] in the styles
const PRESSED = `${LIGHTS}, a, button, .join__agent, .pt__clip, .pt__head`;
const AFTER = 450; // ms it stays lit after the finger lifts, so a quick tap is seen too

const place = (button: HTMLElement, event: PointerEvent) => {
  const box = button.getBoundingClientRect();
  button.style.setProperty("--light-x", `${Math.round(event.clientX - box.left)}px`);
  button.style.setProperty("--light-y", `${Math.round(event.clientY - box.top)}px`);
};

/**
 * Tells a button where the pointer is on it, so the light in buttons.css can follow, and marks what a
 * finger is pressing. One set of listeners for the whole page.
 */
export function useButtonLight() {
  useEffect(() => {
    const waits = new Map<HTMLElement, number>();
    const at = (event: PointerEvent, what: string) =>
      event.target instanceof Element ? event.target.closest<HTMLElement>(what) : null;

    const onMove = (event: PointerEvent) => {
      const button = event.pointerType === "touch" ? null : at(event, LIGHTS);
      if (button) place(button, event);
    };
    const onDown = (event: PointerEvent) => {
      const part = event.pointerType === "touch" ? at(event, PRESSED) : null;
      if (!part) return;
      if (part.matches(LIGHTS)) place(part, event);
      clearTimeout(waits.get(part));
      waits.set(part, 0);
      part.dataset.lit = "";
    };
    const onUp = (event: PointerEvent) => {
      if (event.pointerType !== "touch") return;
      for (const [part, wait] of waits) {
        if (wait) continue;
        const off = () => {
          delete part.dataset.lit;
          waits.delete(part);
        };
        waits.set(part, window.setTimeout(off, AFTER));
      }
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
    return () => {
      for (const wait of waits.values()) clearTimeout(wait);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
    };
  }, []);
}
