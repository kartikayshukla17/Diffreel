import { useEffect } from "react";

/** Tells a button where the pointer is on it, so the light in buttons.css can follow. One listener for them all. */
export function useButtonLight() {
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch" || !(event.target instanceof Element)) return;
      const button = event.target.closest<HTMLElement>(".btn, .theme-btn, .nav__toggle");
      if (!button) return;
      const box = button.getBoundingClientRect();
      button.style.setProperty("--light-x", `${Math.round(event.clientX - box.left)}px`);
      button.style.setProperty("--light-y", `${Math.round(event.clientY - box.top)}px`);
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    return () => document.removeEventListener("pointermove", onMove);
  }, []);
}
