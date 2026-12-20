// The player: HyperFrames' own player, playing the composition the export
// renders, so what plays here is what the MP4 will show.

import { type CSSProperties, useEffect, useRef } from "react";
import { clock } from "./clock.ts";

/** The parts of <hyperframes-player> the editor uses. */
export interface PlayerElement extends HTMLElement {
  play(): void;
  pause(): void;
  seek(seconds: number): void;
  readonly paused: boolean;
  readonly duration: number;
  currentTime: number;
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "hyperframes-player": React.DetailedHTMLProps<
        React.HTMLAttributes<HTMLElement>,
        HTMLElement
      > & {
        src?: string;
        width?: number;
        height?: number;
      };
    }
  }
}

/** Reports from the player closer than this to the smooth time are left alone. */
const DRIFT = 0.15;

/** One player per page, so the keys and the timeline can reach it. */
export const player = {
  element: null as PlayerElement | null,
  /** While someone drags the playhead, the pointer sets the time, not the player's late reports. */
  scrubbing: false,
  /** The time to draw on the next frame, so a fast drag asks for one frame at a time. */
  wanted: null as number | null,
  /** The player's last report while playing, and when it came, to move smoothly between reports. */
  anchor: { seconds: 0, at: 0 },
  frame: 0,
  seek(seconds: number) {
    clock.set(seconds);
    this.anchor = { seconds, at: performance.now() };
    if (this.wanted === null) {
      requestAnimationFrame(() => {
        if (this.wanted !== null) this.element?.seek(this.wanted);
        this.wanted = null;
      });
    }
    this.wanted = seconds;
  },
  toggle() {
    const element = this.element;
    if (!element) return;
    if (element.paused) element.play();
    else element.pause();
  },
  /** The player says the time only every 100ms: between its reports, move with the clock. */
  run(total: number) {
    cancelAnimationFrame(this.frame);
    const tick = (now: number) => {
      const element = this.element;
      if (!element || element.paused) return;
      if (!this.scrubbing) {
        const seconds = this.anchor.seconds + (now - this.anchor.at) / 1000;
        clock.set(Math.min(total, Math.max(clock.get(), seconds)));
      }
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
  },
  stop() {
    cancelAnimationFrame(this.frame);
  },
  /** A report from the player. Small differences are kept smooth; a real jump is followed. */
  heard(seconds: number) {
    if (this.scrubbing) return;
    const now = performance.now();
    const element = this.element;
    if (!element || element.paused) {
      clock.set(seconds);
      this.anchor = { seconds, at: now };
      return;
    }
    if (Math.abs(seconds - clock.get()) > DRIFT) {
      clock.set(seconds);
      this.anchor = { seconds, at: now };
    } else {
      this.anchor = { seconds: clock.get(), at: now };
    }
  },
};

interface Props {
  version: number;
  /** The shape shown: 16:9, 1:1 or 9:16. */
  shape: string;
  width: number;
  height: number;
  /** The video's whole length, end card included. */
  total: number;
  onPlaying(playing: boolean): void;
}

export function Player({ version, shape, width, height, total, onPlaying }: Props) {
  const ref = useRef<PlayerElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    player.element = element;
    const controller = new AbortController();
    const { signal } = controller;
    // A changed video reloads the composition: carry on from the same moment.
    element.addEventListener("ready", () => element.seek(Math.min(clock.get(), total)), { signal });
    element.addEventListener(
      "timeupdate",
      (event) => {
        const detail = (event as CustomEvent<{ currentTime?: number }>).detail;
        player.heard(detail?.currentTime ?? element.currentTime);
      },
      { signal },
    );
    element.addEventListener(
      "play",
      () => {
        player.anchor = { seconds: clock.get(), at: performance.now() };
        player.run(total);
        onPlaying(true);
      },
      { signal },
    );
    const stopped = () => {
      player.stop();
      onPlaying(false);
    };
    element.addEventListener("pause", stopped, { signal });
    element.addEventListener("ended", stopped, { signal });
    return () => {
      player.stop();
      controller.abort();
      if (player.element === element) player.element = null;
    };
  }, [total, onPlaying]);

  return (
    <div
      className="player__frame"
      style={{ aspectRatio: `${width} / ${height}`, "--ratio": width / height } as CSSProperties}
    >
      <hyperframes-player
        ref={ref}
        className="player__video"
        src={`/composition/index.html?v=${version}&shape=${shape}`}
        width={width}
        height={height}
      />
    </div>
  );
}
