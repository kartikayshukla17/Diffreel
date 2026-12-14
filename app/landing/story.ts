/*
  A looping story on the browser's own animation engine. Each moving part gets one long animation that
  lasts the whole loop, all on one clock, so nothing can drift. Only transform and opacity move, so the
  frames are made off the main thread and stay smooth while the page is busy.
*/

/** [time in ms, styles, easing from here to the next stop] */
export type Stop = [at: number, style: { opacity?: number; transform?: string }, easing?: string];

export const OUT = "cubic-bezier(.23, 1, .32, 1)";

export function createStory(loop: number) {
  const all: Animation[] = [];
  return {
    /** The first stop must be at 0 and the last at the end of the loop */
    move(target: Element | null | undefined, stops: Stop[]) {
      if (!target) return;
      const animation = target.animate(
        stops.map(([at, style, easing = "linear"]) => ({ ...style, easing, offset: at / loop })),
        { duration: loop, iterations: Number.POSITIVE_INFINITY },
      );
      animation.pause();
      animation.currentTime = 0;
      all.push(animation);
    },
    now: () => Number(all[0]?.currentTime ?? 0) % loop,
    seek(at: number) {
      for (const animation of all) animation.currentTime = at;
    },
    play() {
      // One shared start, so no part is a frame behind another
      const at = Number(all[0]?.currentTime ?? 0) % loop;
      const start = Number(document.timeline.currentTime ?? 0) - at;
      for (const animation of all) animation.startTime = start;
    },
    pause() {
      const at = Number(all[0]?.currentTime ?? 0) % loop;
      for (const animation of all) {
        animation.pause();
        animation.currentTime = at;
      }
    },
    stop() {
      for (const animation of all) animation.cancel();
    },
  };
}
