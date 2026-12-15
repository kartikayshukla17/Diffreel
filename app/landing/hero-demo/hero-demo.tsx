import {
  PauseCircleIcon,
  PauseCircleSolidIcon,
  PlayCircleIcon,
  PlayCircleSolidIcon,
} from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { useEffect, useRef, useState } from "react";

import type { Act } from "../../stageshow/act";
import { Button, Field } from "../../stageshow/controls";
import { Collapse, Roll, Stream } from "../../stageshow/motion";
import { Stage } from "../../stageshow/stage";
import { Window } from "../../stageshow/window";
import { EDITOR_LOOK } from "../look";
import { Timeline, type VideoClip } from "../timeline";
import "./hero-demo.css";

/*
  The hero's product shot. One thing happens: you ask the agent for a change and the timeline changes.
  Beats: the request is typed and sent; the test clip is selected, gets shorter, and everything after
  it moves up; the agent says what it did; the video plays into the tests and they pass. Undo puts it all
  back, which is also the loop's reset.
*/

const ASK = "Shorten the test run";
const REPLY = "Done. The test run went from 18\u00a0s to\u00a06\u00a0s.";
const WORDS = REPLY.split(" ").length;

// Seconds on the timeline. The lanes always show the first 92 s, so a shorter video shows as free space.
const LENGTH = 92;
const CUT = 12;
const TESTS = 52;
const START = 49;

type S = {
  draft: string;
  sent: boolean;
  words: number;
  selected: boolean;
  short: boolean;
  playing: boolean;
  t: number;
};

const initial: S = {
  draft: "",
  sent: false,
  words: 0,
  selected: false,
  short: false,
  playing: false,
  t: START,
};
const poster: S = { ...initial, sent: true, words: WORDS, short: true, t: TESTS + 5 };

async function script(a: Act<S>) {
  await a.wait(1100);
  a.mark("ask");
  await a.type("draft", ASK, { interval: 46 });
  await a.wait(350);
  a.put({ sent: true, draft: "" });
  await a.wait(650);
  a.mark("select");
  a.put({ selected: true });
  await a.wait(550);
  a.mark("cut");
  a.put({ short: true });
  await a.wait(500);
  for (let words = 1; words <= WORDS; words++) {
    a.put({ words });
    await a.wait(55);
  }
  await a.wait(900);
  a.mark("play");
  a.put({ selected: false, playing: true });
  for (let t = START + 1; t <= TESTS + 5; t++) {
    a.put({ t });
    // Playback runs a little faster than the clock, so the tests do not keep people waiting
    await a.wait(650);
  }
  a.put({ playing: false });
  a.mark("passed");
  await a.wait(2200);
  a.mark("undo");
  await a.key("cmd+z");
  a.put({ ...initial });
  await a.wait(1000);
}

const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;

type Props = { paused: boolean; onToggle: () => void };

const PHONE = "(max-width: 47.9375em)"; // and an opened foldable
const SMALL = { width: 358, height: 456 }; // the small design, in the stage's own px

/**
 * On a phone the shot is as tall as the words leave room for (hero.css), so the small design is drawn at
 * that height and the whole window is seen. Anywhere else it keeps its own.
 */
function useRoom() {
  const shot = useRef<HTMLDivElement>(null);
  const [small, setSmall] = useState({ below: 560, ...SMALL });
  useEffect(() => {
    const node = shot.current;
    if (!node) return;
    const phone = window.matchMedia(PHONE);
    const measure = () => {
      const scale = node.clientWidth / SMALL.width;
      const height = Math.floor(node.clientHeight / scale);
      setSmall(
        phone.matches && scale ? { ...SMALL, below: 600, height } : { ...SMALL, below: 560 },
      );
    };
    const size = new ResizeObserver(measure);
    size.observe(node);
    phone.addEventListener("change", measure);
    return () => {
      size.disconnect();
      phone.removeEventListener("change", measure);
    };
  }, []);
  return { shot, small };
}

export function HeroDemo({ paused, onToggle }: Props) {
  const { shot, small } = useRoom();
  return (
    <div className="hd ed">
      {/* A Mac desktop behind the window. Photo: Emerald Bay, Lake Tahoe, by John D., CC BY 2.0 (credit in the footer) */}
      <img
        className="hd-wall"
        src="/assets/img/desktop-1720.webp"
        srcSet="/assets/img/desktop-900.webp 900w, /assets/img/desktop-1720.webp 1720w"
        // A phone shows little of it behind the window, so the small file is enough at any density
        sizes="(max-width: 39.9375em) 300px, (max-width: 63.9375em) 100vw, 60vw"
        width={1720}
        height={1396}
        alt=""
      />
      <div className="hd-menu">
        <span className="hd-menu__items" aria-hidden="true">
          <b>Diffreel</b>
          <span>File</span>
          <span>Edit</span>
          <span>View</span>
          <span>Window</span>
        </span>
        <button type="button" className="hd-toggle" onClick={onToggle}>
          <PikaIcon icon={paused ? PlayCircleIcon : PauseCircleIcon} size={16} />
          {paused ? "Play animation" : "Pause animation"}
        </button>
      </div>
      <div
        ref={shot}
        className="hd-shot"
        role="img"
        aria-label="The Diffreel editor. Someone asks the agent to shorten the test run, and the test clip on the timeline gets 12 seconds shorter."
      >
        <div aria-hidden="true">
          <Stage<S>
            key={paused ? "still" : "live"}
            width={800}
            height={664}
            compact={small}
            fill
            theme="dark"
            fidelity="realistic"
            tokens={EDITOR_LOOK}
            keys={{ wide: "bottom-right", compact: "bottom" }}
            initial={initial}
            poster={poster}
            script={paused ? undefined : script}
          >
            {(s, _rect, layout) => (
              <Window
                title="Add retry waits to webhooks"
                className="hd-win"
                toolbar={
                  <Button variant="primary" size="small" className="hd-export">
                    Export
                  </Button>
                }
              >
                <div className="hd-main">
                  <div className="hd-player">
                    <Screen s={s} />
                    {layout === "wide" && <Controls s={s} />}
                  </div>
                  {layout === "wide" ? <Agent s={s} /> : <Ask s={s} />}
                </div>
                <TimelineAt s={s} compact={layout === "compact"} />
              </Window>
            )}
          </Stage>
        </div>
      </div>
    </div>
  );
}

/** The video itself: the code change, then the test run. */
function Screen({ s }: { s: S }) {
  const tests = s.t >= TESTS;
  return (
    <div className="hd-screen">
      <div className="hd-scene" data-on={!tests || undefined}>
        <div className="hd-file">src/webhooks/deliver.ts</div>
        <div className="hd-line">async function deliver(hook, attempt = 0) {"{"}</div>
        <div className="hd-line">{"  const res = await post(hook.url, hook.body);"}</div>
        <div className="hd-line">{"  if (res.ok) return res;"}</div>
        <div className="hd-line" data-kind="del">
          {"- return deliver(hook);"}
        </div>
        <div className="hd-line" data-kind="add">
          {"+ if (attempt === 5) throw new GaveUp(hook.id);"}
        </div>
        <div className="hd-line" data-kind="add">
          {"+ await sleep(backoff(attempt));"}
        </div>
        <div className="hd-line" data-kind="add">
          {"+ return deliver(hook, attempt + 1);"}
        </div>
        <div className="hd-line hd-end">{"}"}</div>
        <div className="hd-caption">Now each retry waits longer than the last.</div>
      </div>
      <div className="hd-scene" data-on={tests || undefined}>
        <div className="hd-file">Terminal</div>
        <div className="hd-line">$ npm test webhooks</div>
        {[
          "delivers on the first try",
          "waits before the second try",
          "doubles the wait each time",
          "gives up after five tries",
        ].map((name, i) => (
          <div key={name} className="hd-line hd-test" data-on={s.t > TESTS + i || undefined}>
            <b>pass</b> {name}
          </div>
        ))}
        <div className="hd-line hd-test hd-total" data-on={s.t > TESTS + 4 || undefined}>
          4 passed in 2.1 s
        </div>
        <div className="hd-caption">All five attempts are covered.</div>
      </div>
    </div>
  );
}

function Controls({ s }: { s: S }) {
  return (
    <div className="hd-controls">
      <span className="hd-play">
        <PikaIcon icon={s.playing ? PauseCircleSolidIcon : PlayCircleSolidIcon} size={22} />
      </span>
      <span className="hd-time">
        <b>{clock(s.t)}</b> / <Roll>{clock(s.short ? LENGTH - CUT : LENGTH)}</Roll>
      </span>
      <span className="hd-size">16:9</span>
    </div>
  );
}

function Agent({ s }: { s: S }) {
  return (
    <div className="hd-agent">
      <div className="hd-thread">
        <div className="hd-me">Make a short video of this session</div>
        <div className="hd-reply">
          {"Cut 2\u00a0h 14\u00a0min down to 1:32, with your prompt first."}
        </div>
        <Collapse open={s.sent} reveal="drop" from="below">
          <div className="hd-turn">
            <div className="hd-me">{ASK}</div>
            <Stream className="hd-reply" text={REPLY} count={s.words} />
          </div>
        </Collapse>
      </div>
      <Ask s={s} />
    </div>
  );
}

function Ask({ s }: { s: S }) {
  return (
    <Field
      className="hd-ask"
      value={s.draft}
      placeholder="Ask for a change"
      focused={!s.sent && s.draft.length > 0}
    />
  );
}

function TimelineAt({ s, compact }: { s: S; compact: boolean }) {
  const end = TESTS + 18 - (s.short ? CUT : 0);
  const video: VideoClip[] = [
    { scene: "prompt", name: "Prompt", from: 0, to: 12 },
    { scene: "backoff", name: "backoff.ts", from: 12, to: 34 },
    { scene: "deliver", name: "deliver.ts", from: 34, to: TESTS },
    { scene: "tests", name: "Tests", from: TESTS, to: end, length: 18 },
    { scene: "result", name: "Deliveries", from: end, to: end + 22 },
  ];
  const voice = [
    { from: 0.5, to: 11 },
    { from: 12.5, to: 32 },
    { from: 35, to: 50.5 },
    { from: TESTS + 0.5, to: end - 0.5 },
    { from: end + 0.5, to: end + 20.5 },
  ];
  const captions = [
    { text: "No wait at all.", from: 0, to: 12 },
    { text: "The wait doubles each time.", from: 12, to: 34 },
    { text: "Now each retry waits longer than the last.", from: 34, to: TESTS },
    { text: "All five attempts are covered.", from: TESTS, to: end },
    { text: "The third one gets through.", from: end, to: end + 22 },
  ];
  return (
    <div className="hd-timeline">
      <Timeline
        video={video}
        voice={voice}
        captions={captions}
        t={s.t}
        step={compact ? 30 : 20}
        frame={compact ? 20 : 18}
        selected={s.selected ? "tests" : undefined}
        playing={s.playing}
      />
    </div>
  );
}
