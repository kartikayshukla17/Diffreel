import { useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
import type { Act } from "../../stageshow/act";
import { Roll, Swap } from "../../stageshow/motion";
import { PAGE_LOOK } from "../look";
import { useTheme } from "../theme";
import { PauseButton, Picture, Tile } from "./tile";

/** The session as a strip: [share of the width, what it is]. No kind means waiting, which gets cut. */
const SESSION: [number, string?][] = [
  [4, "chat"],
  [9],
  [5, "code"],
  [13],
  [3, "term"],
  [11],
  [4, "code"],
  [8],
  [6, "code"],
  [14],
  [4, "term"],
  [10],
  [5, "web"],
  [4],
];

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

export function CutTile() {
  const { shown } = useTheme();
  const [paused, setPaused] = useState(false);
  return (
    <Tile
      id="cuts"
      title="Cuts out the waiting"
      text="The agent keeps the prompt, the changes and the result."
      control={<PauseButton what="cutting" paused={paused} onToggle={() => setPaused(!paused)} />}
    >
      <Picture<S> from={from} to={to} loop paused={paused} tokens={PAGE_LOOK} play={play}>
        {({ step }) => (
          <div className="bt-cut" data-cut={step !== "read" || undefined}>
            <div className="bt-cut__status">
              <ThinkingOrb state={ORB[step]} size={64} theme={shown} paused={paused} />
              <Swap id={step}>{STATUS[step]}</Swap>
            </div>
            <div className="bt-cut__time">
              <Roll>{step === "read" ? "2\u00a0h 14\u00a0min" : "1:32"}</Roll>
              <small>{"from 2\u00a0h 14\u00a0min"}</small>
            </div>
            <div className="bt-cut__strip">
              {SESSION.map(([share, kind], i) => (
                <i
                  // biome-ignore lint/suspicious/noArrayIndexKey: a fixed drawing
                  key={i}
                  data-kind={kind}
                  style={{ "--w": `${share}%`, "--c": kind && `var(--l-${kind})` }}
                />
              ))}
            </div>
          </div>
        )}
      </Picture>
    </Tile>
  );
}
