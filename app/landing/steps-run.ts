import { useEffect, useRef } from "react";
import { useReducedMotion } from "../stageshow/reduced-motion";

/**
 * Plays the step pictures once each, in order. A picture waits until half of it is on screen and any
 * picture before it has finished. The page is served with every picture finished, so without a script,
 * or under reduced motion, nothing is missing. What moves, and when, is in steps.css.
 */
export function useStepsRun() {
  const list = useRef<HTMLOListElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!list.current || reduced) return;
    const cards = [...list.current.children] as HTMLElement[];
    let stopped = false;
    let queue = Promise.resolve();

    const run = async (card: HTMLElement) => {
      if (stopped) return;
      card.dataset.play = "go";
      // Reads the times back from the stylesheet, so they are written in one place
      const moves = card.getAnimations({ subtree: true });
      await Promise.allSettled(moves.map((move) => move.finished));
      delete card.dataset.play;
    };

    const view = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          view.unobserve(target);
          queue = queue.then(() => run(target.parentElement as HTMLElement));
        }
      },
      { threshold: 0.5 },
    );

    for (const card of cards) {
      const { top, bottom } = card.getBoundingClientRect();
      // Already being read: emptying it now would be a flash
      if (top < window.innerHeight && bottom > 0) continue;
      card.dataset.play = "wait";
      view.observe(card.querySelector(".step__shot") as HTMLElement);
    }

    return () => {
      stopped = true;
      view.disconnect();
      for (const card of cards) delete card.dataset.play;
    };
  }, [reduced]);

  return list;
}
