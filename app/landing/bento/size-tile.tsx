import { type CSSProperties, useState } from "react";

import type { Act } from "../../stageshow/act";
import { PAGE_LOOK } from "../look";
import { PauseButton, Picture, Tile } from "./tile";

/** The same code and the same test run, broken to fit each shape. A + marks an added line. */
const FRAMES = [
  {
    size: "16:9",
    use: "Wide",
    shape: "wide",
    code: ["tries += 1;", "if (tries > 4) return;"],
    added: ["+ queue.add(hook, { wait });"],
    command: "$ npm test webhooks",
  },
  {
    size: "1:1",
    use: "Square",
    shape: "square",
    code: ["tries += 1;", "if (tries > 4) return;"],
    added: ["+ queue.add(hook,", "+   { wait });"],
    command: "$ npm test webhooks",
  },
  {
    size: "9:16",
    use: "Tall",
    shape: "tall",
    code: ["tries += 1;", "if (tries > 4)", "  return;"],
    added: ["+ queue.add(", "+   hook,", "+  { wait });"],
    command: "$ npm test",
  },
];
const TESTS = ["first try", "retries", "long wait", "gives up"];

/** The edit under all three, in seconds. The same cuts as the editor further down the page */
const VIDEO = 92;
const CLIPS = [
  ["chat", 0, 12],
  ["code", 12, 36],
  ["code", 36, 52],
  ["term", 52, 70],
  ["web", 70, 92],
] as const;

/** Each beat is a moment in the video: the playhead glides to `at` while the frames change */
const BEATS = [
  { at: 36, scene: "code", added: 0, passed: 0, takes: 0 },
  { at: 42, scene: "code", added: 1, passed: 0, takes: 1500 },
  { at: 52, scene: "code", added: 1, passed: 0, takes: 2300 },
  { at: 57, scene: "tests", added: 1, passed: 0, takes: 900 },
  { at: 60, scene: "tests", added: 1, passed: 2, takes: 600 },
  { at: 63, scene: "tests", added: 1, passed: 4, takes: 600 },
  { at: 70, scene: "tests", added: 1, passed: 4, takes: 2600 },
];

type S = { beat: number };

const play = async (a: Act<S>) => {
  await a.wait(500);
  for (let beat = 1; beat < BEATS.length; beat++) {
    a.put({ beat });
    await a.wait(BEATS[beat].takes);
  }
  a.put({ beat: 0 });
  await a.wait(100);
};

function Frame({ frame, beat }: { frame: (typeof FRAMES)[number]; beat: number }) {
  const { scene, added, passed } = BEATS[beat];
  return (
    <div className="bt-size" data-shape={frame.shape}>
      <div className="bt-size__frame">
        <div className="bt-size__window">
          <div className="bt-size__bar">
            <i />
            <i />
            <i />
            <span>{scene === "code" ? "deliver.ts" : "Terminal"}</span>
          </div>
          <div className="bt-size__code" data-on={scene === "code" || undefined}>
            {frame.code.map((line) => (
              <span key={line}>{line}</span>
            ))}
            {frame.added.map((line, i) => (
              <span
                key={line}
                data-added={added ? "on" : "off"}
                style={{ "--i": i } as CSSProperties}
              >
                {line}
              </span>
            ))}
          </div>
          <div className="bt-size__code" data-on={scene === "tests" || undefined}>
            <span>{frame.command}</span>
            {TESTS.map((test, i) => (
              <span key={test} data-test={i < passed ? "on" : "off"}>
                <em>pass</em> {test}
              </span>
            ))}
          </div>
        </div>
        <b>{scene === "code" ? "Each retry waits longer." : "All four tests pass."}</b>
      </div>
      <small>
        {frame.use} <span>{frame.size}</span>
      </small>
    </div>
  );
}

export function SizeTile() {
  const [paused, setPaused] = useState(false);
  return (
    <Tile
      id="sizes"
      title="Exports three video sizes"
      text="One edit becomes wide, square and tall, with the code refitted for each."
      control={
        <PauseButton what="video sizes" paused={paused} onToggle={() => setPaused(!paused)} />
      }
    >
      <Picture<S>
        from={{ beat: 0 }}
        to={{ beat: 1 }}
        loop
        paused={paused}
        tokens={PAGE_LOOK}
        play={play}
      >
        {({ beat }) => (
          <div className="bt-sizes">
            <div className="bt-sizes__row">
              {FRAMES.map((frame) => (
                <Frame key={frame.shape} frame={frame} beat={beat} />
              ))}
            </div>
            {/* One edit feeds all three */}
            <div className="bt-edit">
              {CLIPS.map(([kind, start, end]) => (
                <i
                  key={start}
                  data-now={
                    (BEATS[beat].scene === "code" ? start === 36 : start === 52) || undefined
                  }
                  style={{ "--c": `var(--l-${kind})`, "--w": end - start } as CSSProperties}
                />
              ))}
              <span
                style={{
                  transform: `translateX(${(BEATS[beat].at / VIDEO) * 100}%)`,
                  transitionDuration: `${BEATS[beat].takes}ms`,
                }}
              />
            </div>
          </div>
        )}
      </Picture>
    </Tile>
  );
}
