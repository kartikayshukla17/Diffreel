import { PlayCircleSolidIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { Liquid } from "liquid-gooey";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
import type { Act } from "../../stageshow/act";
import { Roll, Swap } from "../../stageshow/motion";
import { PAGE_LOOK } from "../look";
import { useTheme } from "../theme";
import { PauseButton, Picture, Tile } from "./tile";

/** The five moments that are kept: where each starts in the strip and how wide it is, as shares of it */
const KEPT = [
  [0, 0.06],
  [0.2, 0.1],
  [0.46, 0.07],
  [0.67, 0.08],
  [0.86, 0.09],
];
const LAP = 12; // px: how far the pieces run into each other, so no notch is left where they join

const GAP = 0.016; // the clear space beside a piece, as a share of the strip: no bar is drawn in it

/** The waiting, as thin bars: nearly flat, and livelier beside a moment. The same hand as the session strip */
const WAITS = (() => {
  let seed = 11;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  return Array.from({ length: 60 }, (_, i) => {
    const x = (i + 0.5) / 60;
    const off = Math.min(...KEPT.map(([at, wide]) => Math.max(at - x, x - at - wide, 0)));
    const tall = Math.round(
      5 + random() * 3 + Math.exp(-((off / 0.035) ** 2)) * (4 + random() * 12),
    );
    return { tall, near: off < GAP };
  });
})();

type S = { step: "read" | "cut" | "ready" };
const from: S = { step: "read" };
const to: S = { step: "ready" };

const STATUS = { read: "Reading the session", cut: "Cutting the waits", ready: "Ready to edit" };
const ORB = { read: "searching", cut: "solving", ready: "breathing" } as const;

// Out here so that pausing or a new theme does not hand the stage a new script
const play = async (a: Act<S>) => {
  await a.wait(1700);
  a.put({ step: "cut" });
  await a.wait(1500);
  a.put({ step: "ready" });
  await a.wait(4200);
  // The next session arrives, and the strip fills up again
  a.put({ step: "read" });
  await a.wait(900);
};

/**
 * The session as a strip. When it is cut the waits shrink to dots, and the kept moments flow together
 * into one video (liquid-gooey, from Libraries.dev). When the next session arrives they part again.
 */
function Strip({ cut }: { cut: boolean }) {
  const strip = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(324);
  useEffect(() => {
    const node = strip.current;
    if (!node) return;
    const resize = new ResizeObserver(() => setRoom(node.clientWidth));
    resize.observe(node);
    return () => resize.disconnect();
  }, []);

  const widths = KEPT.map(([, wide]) => Math.round(wide * room));
  const joined = (n: number) => widths.slice(0, n).reduce((sum, wide) => sum + wide - LAP, 0);

  return (
    <div
      ref={strip}
      className="bt-cut__strip"
      style={{ "--video": `${joined(KEPT.length) + LAP}px` } as CSSProperties}
    >
      <div className="bt-cut__waits">
        {WAITS.map(({ tall, near }, i) => (
          <i
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed drawing
            key={i}
            data-near={near || undefined}
            style={{ "--tall": tall, "--i": i } as CSSProperties}
          />
        ))}
      </div>
      <Liquid className="bt-cut__kept" blur={3.5} contrast={22} fill="var(--p-tint)">
        {KEPT.map(([at], i) => (
          <Liquid.Item
            key={at}
            x={cut ? joined(i) : Math.round(at * room)}
            transition={{ stiffness: 130, damping: 20, mass: 1 }}
            delay={cut ? 120 + i * 45 : 0}
          >
            <div className="bt-cut__moment" style={{ width: widths[i] }} />
          </Liquid.Item>
        ))}
      </Liquid>
      <span className="bt-cut__play">
        <PikaIcon icon={PlayCircleSolidIcon} size={22} />
      </span>
    </div>
  );
}

export function CutTile() {
  const theme = useTheme();
  const [paused, setPaused] = useState(false);
  return (
    <Tile
      id="cuts"
      title="Cuts out the waiting"
      text="Hours of agent work shrink to the prompt, the changes and the result."
      control={<PauseButton what="cutting" paused={paused} onToggle={() => setPaused(!paused)} />}
    >
      <Picture<S> from={from} to={to} loop paused={paused} tokens={PAGE_LOOK} play={play}>
        {({ step }) => (
          <div className="bt-cut" data-cut={step !== "read" || undefined}>
            <div className="bt-cut__status">
              <ThinkingOrb state={ORB[step]} size={64} theme={theme} paused={paused} />
              <Swap id={step}>{STATUS[step]}</Swap>
            </div>
            <div className="bt-cut__time">
              <Roll>{step === "read" ? "2\u00a0h 14\u00a0min" : "1:32"}</Roll>
              <small>{"from 2\u00a0h 14\u00a0min"}</small>
            </div>
            <Strip cut={step !== "read"} />
          </div>
        )}
      </Picture>
    </Tile>
  );
}
