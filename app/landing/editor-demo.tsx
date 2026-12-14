import { PauseCircleSolidIcon, PlayCircleSolidIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { Scene } from "./scenes";
import { type CaptionClip, Timeline, type VideoClip } from "./timeline";

// The player (public/assets/product/player.js) reads its times and captions from what these draw
const VIDEO: VideoClip[] = [
  { scene: "prompt", name: "Prompt", from: 0, to: 12 },
  { scene: "deliver", name: "deliver.ts", from: 12, to: 36 },
  { scene: "backoff", name: "backoff.ts", from: 36, to: 52 },
  { scene: "tests", name: "Tests", from: 52, to: 70 },
  { scene: "result", name: "Deliveries", from: 70, to: 92 },
];
const VOICE = [
  { from: 0.5, to: 11 },
  { from: 12.5, to: 28.5 },
  { from: 30, to: 50.5 },
  { from: 52.5, to: 68 },
  { from: 70.5, to: 90.5 },
];
const CAPTIONS: CaptionClip[] = [
  { text: "Retries came too fast.", from: 0, to: 12 },
  { text: "The old code called itself with no wait.", from: 12, to: 30 },
  { text: "Now each retry waits longer than the last.", from: 30, to: 52 },
  { text: "The tests cover all five attempts.", from: 52, to: 70 },
  { text: "The third attempt gets through.", from: 70, to: 92 },
];
const START = 32;

export function EditorDemo() {
  return (
    <section className="section ground-inverse" id="editor" aria-labelledby="editor-h">
      <div className="wrap">
        <div className="grid">
          <h2 className="span-5" id="editor-h">
            One timeline for the whole session
          </h2>
          <p className="span-6 start-7">
            Chat, code, terminal and browser share one lane, with the voice and captions under it.
            Drag the playhead, or ask the agent for a change.
          </p>
        </div>
        {/* biome-ignore lint/a11y/useSemanticElements: a fieldset brings its own box and border */}
        <div
          className="ui dr dr--full fill"
          role="group"
          aria-label="Diffreel editor with a 1:32 video open"
          data-player=""
          data-visual=""
        >
          <div className="dr__top" aria-hidden="true">
            <b>Add retry waits to webhooks</b>
            <span className="dr__len">cut from 2 h 14 min</span>
            <span className="dr__sp" />
            <span className="dr__export">Export</span>
          </div>
          <div className="dr__body">
            <div
              className="dr__lib"
              role="img"
              aria-label="What the session holds: 6 prompts, 9 code changes, 23 commands and 2 browser views"
            >
              <p>Session</p>
              <ul>
                <li className="is-on">
                  Prompts<em>6</em>
                </li>
                <li>
                  Code changes<em>9</em>
                </li>
                <li>
                  Commands<em>23</em>
                </li>
                <li>
                  Browser<em>2</em>
                </li>
              </ul>
              <p>Added</p>
              <ul>
                <li>
                  Voiceover<em>5</em>
                </li>
                <li>
                  Captions<em>5</em>
                </li>
              </ul>
            </div>
            <div className="dr__stage">
              <div className="dr__view" role="img" aria-label="The video at the playhead">
                <div className="dr__screen">
                  {VIDEO.map((clip) => (
                    <Scene
                      key={clip.scene}
                      id={clip.scene}
                      start={clip.from}
                      on={START >= clip.from && START < clip.to}
                    />
                  ))}
                  <p className="sc__cap">Now each retry waits longer than the last.</p>
                </div>
              </div>
              <div className="dr__ctl">
                <button className="dr__play m-nolift" type="button" aria-label="Play">
                  <PikaIcon icon={PlayCircleSolidIcon} className="i-play" size={16} />
                  <PikaIcon icon={PauseCircleSolidIcon} className="i-pause" size={16} />
                </button>
                <span>
                  <b data-now="">0:32</b>
                  {" / 1:32"}
                </span>
                <span className="dr__sp" />
                <span>16:9</span>
              </div>
            </div>
            <div
              className="dr__chat"
              role="img"
              aria-label="A chat with the agent, which has cut the setup and shortened the test run"
            >
              <div className="dr__msgs">
                <p className="dr__me">Cut the setup. Start on my prompt.</p>
                <div className="dr__ai">
                  <p>Removed the install and two dead ends. The video now opens on your prompt.</p>
                  <p className="dr__did">0:00 to 0:12</p>
                </div>
                <p className="dr__me">Make the test run shorter.</p>
                <div className="dr__ai">
                  <p>It now runs for 18 seconds and holds on the last line.</p>
                  <p className="dr__did">0:52 to 1:10</p>
                </div>
              </div>
              <p className="dr__ask">Ask for a change</p>
            </div>
          </div>
          <div className="dr__time">
            <Timeline
              video={VIDEO}
              voice={VOICE}
              captions={CAPTIONS}
              t={START}
              step={15}
              frame={6.8}
            >
              <input
                className="dr__scrub"
                aria-label="Playhead"
                type="range"
                min="0"
                max="92"
                step="0.5"
                defaultValue={START}
                aria-valuetext="0:32 of 1:32"
              />
            </Timeline>
          </div>
        </div>
      </div>
    </section>
  );
}
