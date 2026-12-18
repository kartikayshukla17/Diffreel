import { CheckTickCircleIcon, CheckTickCircleSolidIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import type { ReactNode } from "react";
import { AGENTS } from "./agent-logos";
import { useStepsRun } from "./steps-run";
import "./steps.css";

/*
  Each step is the "How to use" card from Libraries.dev (sites/home/how-to-use.html, MIT): one surface, a
  small lit number, the words, and a picture that runs to the card's edges and fades out at its foot.
*/

const logo = Object.fromEntries(AGENTS.map(({ name, Logo }) => [name, Logo]));

const SESSIONS: [agent: string, name: string, length: string][] = [
  ["Claude Code", "Add retry waits", "2 h 14 min"],
  ["Cursor", "Fix the cart total", "48 min"],
  ["Codex", "Move to Node 26", "3 h 06 min"],
  ["Devin", "Speed up search", "1 h 32 min"],
  ["Kiro", "Write the API docs", "37 min"],
  ["Claude Code", "Split the tests", "55 min"],
  ["Cursor", "Log every refund", "1 h 11 min"],
];

const CHAT: [ask: string, done: string, where: string][] = [
  [
    "Cut the setup. Start on my prompt.",
    "Removed the install and two dead ends. The video now opens on your prompt.",
    "0:00 to 0:12",
  ],
  [
    "Make the test run shorter.",
    "It now runs for 18 seconds and holds on the last line.",
    "0:52 to 1:10",
  ],
  [
    "Explain the wait in one line.",
    "Added a caption: “Now each retry waits longer than the last.”",
    "0:30 to 0:52",
  ],
];

const SIZES: [name: string, shape: string, pixels: string][] = [
  ["Wide", "16 / 9", "1920 × 1080"],
  ["Square", "1 / 1", "1080 × 1080"],
  ["Tall", "9 / 16", "1080 × 1920"],
];

export function Steps() {
  const list = useStepsRun();
  return (
    <section className="section" id="steps" aria-labelledby="steps-h">
      <div className="wrap">
        <div className="section-head">
          <h2 id="steps-h">Make a video in 3 steps</h2>
        </div>
        <ol className="steps" ref={list}>
          <Step
            n={1}
            title="Open a session"
            text="Pick one from the list. Diffreel reads the file your agent saved."
          >
            <div className="step__bar">
              <b>Sessions</b>
              <span>shop/api</span>
            </div>
            <ul className="step__rows">
              {SESSIONS.map(([agent, name, length], i) => {
                const Logo = logo[agent];
                return (
                  <li key={name} data-on={i === 0 || undefined}>
                    <i>
                      <Logo />
                    </i>
                    {name}
                    <span>{length}</span>
                  </li>
                );
              })}
            </ul>
          </Step>
          <Step
            n={2}
            title="Edit the video by chat"
            text="Say what to cut, shorten or explain, and the timeline updates."
          >
            <div className="step__chat">
              {CHAT.map(([ask, done, where]) => (
                <div key={ask}>
                  <p className="step__ask">{ask}</p>
                  <p>{done}</p>
                  <p className="step__where">{where}</p>
                </div>
              ))}
            </div>
          </Step>
          <Step
            n={3}
            title="Export the video"
            text="Choose a size and save an MP4 to your computer."
          >
            <div className="step__bar">
              <b>Export</b>
              <span className="step__button">
                <span>Export MP4</span>
                <span>
                  <PikaIcon icon={CheckTickCircleIcon} size={16} />
                  Saved
                </span>
              </span>
            </div>
            <ul className="step__rows">
              {SIZES.map(([name, shape, pixels], i) => (
                <li key={name} data-on={i === 0 || undefined}>
                  <i>
                    <em style={{ aspectRatio: shape }} data-tall={name === "Tall" || undefined} />
                  </i>
                  {name}
                  <span>{pixels}</span>
                  {i === 0 && <PikaIcon icon={CheckTickCircleSolidIcon} size={18} />}
                </li>
              ))}
              <li>
                Voiceover<span>On</span>
              </li>
              <li>
                Captions<span>On</span>
              </li>
            </ul>
          </Step>
        </ol>
      </div>
    </section>
  );
}

type StepProps = { n: number; title: string; text: string; children: ReactNode };

function Step({ n, title, text, children }: StepProps) {
  return (
    <li className="pane step">
      <span className="step__num" aria-hidden="true">
        {n}
      </span>
      <div className="pane__copy">
        <h3>{title}</h3>
        <p>{text}</p>
      </div>
      <div className="step__shot" aria-hidden="true">
        {children}
      </div>
    </li>
  );
}
