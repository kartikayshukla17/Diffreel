import { PauseCircleIcon, PlayCircleIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { Act } from "../../stageshow/act";
import type { Theme } from "../../stageshow/looks";
import { useReducedMotion } from "../../stageshow/reduced-motion";
import { type LookTokens, Stage } from "../../stageshow/stage";

type TileProps = {
  id: string;
  title: string;
  text: string;
  /** A real control, kept outside the picture because that is hidden from screen readers */
  control?: ReactNode;
  /** The picture runs past the tile's foot, so it fades out there */
  fade?: boolean;
  children: ReactNode;
};

/** One tile: page text on top, one picture under it. */
export function Tile({ id, title, text, control, fade, children }: TileProps) {
  return (
    <article className={`pane bt bt--${id}`} id={id}>
      <div className="pane__copy">
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      {control}
      {/* Inert, not only hidden: an effect inside may hold something the keyboard would stop at */}
      <div className={fade ? "bt__picture pane__fade" : "bt__picture"} inert>
        {children}
      </div>
    </article>
  );
}

type PauseProps = { what: string; paused: boolean; onToggle: () => void };

/** Every tile that loops has one. Its name says which tile it stops and what a press will do. */
export function PauseButton({ what, paused, onToggle }: PauseProps) {
  return (
    <button
      type="button"
      className="pause-btn"
      aria-label={`${paused ? "Play" : "Pause"} the ${what} animation`}
      onClick={onToggle}
    >
      <PikaIcon icon={paused ? PlayCircleIcon : PauseCircleIcon} size={20} />
    </button>
  );
}

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

type PictureProps<S extends object> = {
  from: S;
  to: S;
  play: (a: Act<S>) => Promise<void>;
  /** Starts over after each run. A picture that loops needs a pause button on its tile */
  loop?: boolean;
  /** Rests on the last frame */
  paused?: boolean;
  theme?: Theme;
  tokens: LookTokens;
  children: (s: S) => ReactNode;
};

/**
 * A stage exactly as big as its slot, so text is never scaled. It is served on its last frame, so no
 * tile is ever empty: before any script runs, in a screenshot, or above the fold. Once it is off
 * screen it goes back to its first frame, which shows the scene waiting, never a blank. It plays once
 * when half of it is on screen, and then stays on its last frame, unless it is told to loop. Under
 * reduced motion, or paused, it only shows the last frame.
 */
export function Picture<S extends object>({
  from,
  to,
  play,
  loop = false,
  paused = false,
  theme = "light",
  tokens,
  children,
}: PictureProps<S>) {
  const slot = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const still = reduced || paused;
  const [size, setSize] = useState({ width: 340, height: 220 });
  const [seen, setSeen] = useState(false);
  // Set back to the first frame, which only happens where nobody can see it
  const [armed, setArmed] = useState(false);

  useBrowserLayoutEffect(() => {
    const node = slot.current;
    if (!node) return;
    const measure = () =>
      setSize({ width: Math.max(1, node.clientWidth), height: Math.max(1, node.clientHeight) });
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(node);
    const view = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          setArmed(true);
          return;
        }
        if (entry.intersectionRatio < 0.5) return;
        view.disconnect();
        setSeen(true);
      },
      { threshold: [0, 0.5] },
    );
    view.observe(node);
    return () => {
      resize.disconnect();
      view.disconnect();
    };
  }, []);

  return (
    <div ref={slot} className="bt__slot">
      {/* A stage does not notice a new poster, unless its script changes too, so each case mounts a fresh one */}
      <Stage<S>
        key={reduced || (paused && !seen) ? "still" : seen || armed ? "play" : "served"}
        {...size}
        theme={theme}
        fidelity="realistic"
        tokens={tokens}
        initial={from}
        poster={still || !(seen || armed) ? to : from}
        play={loop ? "loop" : "once"}
        script={seen && !still ? play : undefined}
      >
        {(s) => children(s)}
      </Stage>
    </div>
  );
}
