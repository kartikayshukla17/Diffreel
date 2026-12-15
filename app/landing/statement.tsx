import { type CSSProperties, Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { MacPointer } from "../stageshow/cursors";
import { useReducedMotion } from "../stageshow/reduced-motion";
import { AGENTS } from "./agent-logos";
import { PauseButton } from "./bento/tile";
import { ButtonBeam } from "./button-beam";
import { FrameBeam } from "./frame-beam";
import { createStory, OUT, type Stop } from "./story";
import "./statement.css";

/** Both lengths in seconds. Every width in the session strip comes from them, so it is to scale. */
const SESSION = 8040;
const VIDEO = 92;

/**
 * The story, in milliseconds: a raw session, one press, the cut, then the video plays. The cut is
 * quick on purpose, but the page never says how long a real one takes until we have measured it.
 */
const NEAR = 500; // the cursor sets off
const PRESS = 1300;
const CUT = 1650;
const DONE = 5000;
const PLAY = 5700;
const END = 14_700;
const CLEAR = 16_000; // everything leaves together
const LOOP = 16_600;

type Scene = {
  name: string;
  lane: "chat" | "code" | "term" | "web";
  /** Where it starts in the video, in seconds. The same cuts as the editor above this section */
  start: number;
  end: number;
  /** Where it was in the session, 0 to 1 */
  at: number;
  /** Its share of the height where the video runs down the page */
  tall: number;
  shot: ReactNode;
};

const SCENES: Scene[] = [
  {
    name: "Prompt",
    lane: "chat",
    start: 0,
    end: 12,
    at: 0.04,
    tall: 22,
    shot: (
      <p className="reel__say">
        Failed webhooks retry instantly and flood the server. Add a wait between tries.
      </p>
    ),
  },
  {
    name: "First change",
    lane: "code",
    start: 12,
    end: 36,
    at: 0.235,
    tall: 22,
    shot: (
      <div className="reel__code">
        <span data-line="del">- return deliver(hook);</span>
        <span data-line="add">+ await sleep(backoff(attempt));</span>
        <span data-line="add">+ return deliver(hook, attempt + 1);</span>
      </div>
    ),
  },
  {
    name: "Second change",
    lane: "code",
    start: 36,
    end: 52,
    at: 0.5,
    tall: 16,
    shot: (
      <div className="reel__code">
        <span data-line="add">+ backoff = (n) =&gt;</span>
        <span data-line="add">{"+   1000 * 2 ** n;"}</span>
      </div>
    ),
  },
  {
    name: "Tests",
    lane: "term",
    start: 52,
    end: 70,
    at: 0.71,
    tall: 16,
    shot: (
      <div className="reel__code">
        <span>$ npm test webhooks</span>
        <span>
          <b>4 passed</b> in 2.1 s
        </span>
      </div>
    ),
  },
  {
    name: "Result",
    lane: "web",
    start: 70,
    end: 92,
    at: 0.925,
    tall: 24,
    shot: (
      <ul className="reel__rows">
        <li>
          Try 1 <em data-bad="">Failed</em>
        </li>
        <li>
          Try 2, after 1 s <em data-bad="">Failed</em>
        </li>
        <li>
          Try 3, after 2 s <em>Delivered</em>
        </li>
      </ul>
    ),
  },
];

/** Where each scene's frame starts and ends, as a share of the film */
const WIDE = SCENES.map((s) => [s.start / VIDEO, s.end / VIDEO]);
const TALL = SCENES.map((_, i) => {
  const upTo = (n: number) => SCENES.slice(0, n).reduce((sum, s) => sum + s.tall, 0) / 100;
  return [upTo(i), upTo(i + 1)];
});

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;
const lane = (s: Scene) => ({ "--c": `var(--l-${s.lane})` }) as CSSProperties;
const round = (n: number) => Math.round(n * 100) / 100;

/**
 * The session as a row of thin bars: nearly flat while it waits, busy around the moments that are kept.
 * Once the cut has read it, the bars step aside for each moment, so its line is never drawn across one.
 */
function wave(bars: number, down: boolean, read: boolean) {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  let d = "";
  for (let i = 0; i < bars; i++) {
    const x = (i + 0.5) / bars;
    const near = Math.max(...SCENES.map((s) => Math.exp(-(((x - s.at) / 0.028) ** 2))));
    const half = round(2 + random() * 3 + near * (10 + random() * 26));
    if (
      read &&
      SCENES.some((s) => Math.abs(x - s.at) < 0.72 / bars + (s.end - s.start) / SESSION / 2)
    )
      continue;
    const p = round(x * 1000);
    d += down ? `M${50 - half} ${p}H${50 + half}` : `M${p} ${50 - half}V${50 + half}`;
  }
  return d;
}

/**
 * From a moment's true width in the session to the width of its frame in the video: a fan of fine
 * strands, evenly spread at both ends, over the faint light between its two edges.
 */
function beam(s: Scene, [from, to]: number[], down: boolean) {
  const half = (s.end - s.start) / SESSION / 2;
  const strand = (u: number) => {
    const a = round((s.at - half + 2 * half * u) * 1000);
    const b = round((from + (to - from) * u) * 1000);
    return { a, b };
  };
  const there = ({ a, b }: { a: number; b: number }) =>
    down ? `M0 ${a}C44 ${a} 56 ${b} 100 ${b}` : `M${a} 0C${a} 44 ${b} 56 ${b} 100`;
  const back = ({ a, b }: { a: number; b: number }) =>
    down ? `V${b}C56 ${b} 44 ${a} 0 ${a}Z` : `H${b}C${b} 56 ${a} 44 ${a} 0Z`;
  const count = Math.round(((to - from) * 1000) / (down ? 16 : 10));
  return {
    light: there(strand(0)) + back(strand(1)),
    strands: Array.from({ length: count + 1 }, (_, i) => there(strand(i / count))).join(""),
  };
}

/** The drawing runs across on a wide screen and down on a narrow one. CSS shows one of the two. */
const DRAWINGS = [
  {
    way: "across",
    down: false,
    box: "0 0 1000 100",
    unread: wave(240, false, false),
    bars: wave(240, false, true),
    frames: WIDE,
  },
  {
    way: "down",
    down: true,
    box: "0 0 100 1000",
    unread: wave(110, true, false),
    bars: wave(110, true, true),
    frames: TALL,
  },
];

type Phase = "raw" | "near" | "press" | "cut" | "done" | "play";

const phaseAt = (t: number): Phase => {
  if (t < NEAR || t >= CLEAR) return "raw";
  if (t < PRESS) return "near";
  if (t < CUT) return "press";
  if (t < DONE) return "cut";
  return t < PLAY ? "done" : "play";
};

/**
 * How the line reads the session: fast through the waiting, then almost still on each kept moment, until
 * its beam has landed and its frame is open. So the line is never ahead of what it has found.
 * READ is its place, 0 to 1, every 80 ms or so, with the curve to the next one. FOUND is when it reaches each moment.
 */
const { READ, FOUND } = (() => {
  const STEPS = 2000;
  const WAITING = 1300; // ms for the whole strip, if nothing in it were kept
  const MOMENT = 380; // ms more for each kept moment
  const SPREAD = 0.012; // how much of the strip it slows down over
  const bump = (x: number, at: number) => Math.exp(-(((x - at) / SPREAD) ** 2)) / (SPREAD * 1.7725);
  // It slows just past the moment, because that is when the beam pours. The two ends ease it in and out
  const pace = (x: number) =>
    WAITING +
    MOMENT * SCENES.reduce((sum, s) => sum + bump(x, s.at + SPREAD / 2), 0) +
    160 * (bump(x, 0) + bump(x, 1));
  const spent = [0]; // the time it has taken to get to each step
  for (let i = 0; i < STEPS; i++) spent.push(spent[i] + pace((i + 0.5) / STEPS) / STEPS);
  const scale = (DONE - CUT) / spent[STEPS];
  const places: [at: number, place: number][] = [];
  const count = Math.round((DONE - CUT) / 80);
  let i = 0;
  for (let n = 0; n < count; n++) {
    const at = ((DONE - CUT) * n) / count;
    while (spent[i + 1] * scale < at) i++;
    const part = (at / scale - spent[i]) / (spent[i + 1] - spent[i]);
    places.push([CUT + at, (i + part) / STEPS]);
  }
  places.push([DONE, 1]);
  // Each curve leaves and arrives at the line's real speed, so a few stops are as smooth as many
  const READ = places.map(([at, place], n): [at: number, place: number, easing: string] => {
    const next = places[n + 1];
    if (!next) return [at, place, "linear"];
    const third = (x: number) => (next[0] - at) / (pace(x) * scale) / (next[1] - place) / 3;
    return [
      at,
      place,
      `cubic-bezier(.3333, ${third(place).toFixed(4)}, .6667, ${(1 - third(next[1])).toFixed(4)})`,
    ];
  });
  return { READ, FOUND: SCENES.map((s) => CUT + spent[Math.round(s.at * STEPS)] * scale) };
})();
const playsAt = (second: number) => PLAY + ((END - PLAY) * second) / VIDEO;

/** From finding a moment to its frame starting to show, just before the beam reaches it */
const LANDS = 120;

/** The video's length while it is being cut: it runs up to each scene's end as that scene lands */
function lengthAt(t: number) {
  if (t < CUT) return 0;
  let length = 0;
  SCENES.forEach((s, i) => {
    const u = Math.min(1, Math.max(0, (t - FOUND[i] - LANDS) / 300));
    length += (s.end - s.start) * (1 - (1 - u) ** 3);
  });
  return Math.round(length);
}

const pick = (root: Element, name: string) => [...root.querySelectorAll(`[data-move="${name}"]`)];

/** Every part of the picture and what it does over one loop */
function direct(root: HTMLElement) {
  const story = createStory(LOOP);
  const gone: Stop[] = [
    [CLEAR, { opacity: 1 }, "ease-out"],
    [CLEAR + 350, { opacity: 0 }],
    [LOOP, { opacity: 0 }],
  ];

  story.move(root.querySelector(".reel__cursor"), [
    [0, { opacity: 0, transform: "translate(-140px, 96px)" }],
    [NEAR, { opacity: 0, transform: "translate(-140px, 96px)" }, "cubic-bezier(.45, 0, .1, 1)"],
    [NEAR + 200, { opacity: 1 }],
    [PRESS - 60, { transform: "none" }],
    [CUT + 150, { opacity: 1, transform: "none" }, "ease-out"],
    [CUT + 400, { opacity: 0, transform: "none" }],
    [LOOP, { opacity: 0, transform: "none" }],
  ]);

  for (const down of [false, true]) {
    const way = down ? "down" : "across";
    const to = (n: number) => (down ? `translateY(${n}%)` : `translateX(${n}%)`);

    // Away from the session, towards the video
    const away = (n: number) => (down ? `translateX(${n}%)` : `translateY(${n}%)`);

    // The unread half leaves as the line passes: the window slides one way and its picture the other
    const read = (name: string, direction: 1 | -1) => {
      for (const part of pick(root, `${name}-${way}`))
        story.move(part, [
          [0, { transform: to(0), opacity: 1 }],
          ...READ.map(
            ([at, x, curve]): Stop => [
              at,
              { transform: to(100 * direction * x), opacity: 1 },
              curve,
            ],
          ),
          [CLEAR + 349, { transform: to(100 * direction), opacity: 1 }],
          [CLEAR + 350, { transform: to(0), opacity: 0 }, "ease-out"],
          [LOOP, { transform: to(0), opacity: 1 }],
        ]);
    };
    read("unread", 1);
    read("unread-picture", -1);

    for (const line of pick(root, `line-${way}`))
      story.move(line, [
        [0, { transform: to(0), opacity: 0 }],
        [CUT - 150, { transform: to(0), opacity: 0 }, "ease-out"],
        ...READ.map(([at, x, curve]): Stop => [at, { transform: to(100 * x), opacity: 1 }, curve]),
        [DONE + 200, { transform: to(100), opacity: 0 }],
        [LOOP, { transform: to(100), opacity: 0 }],
      ]);

    // Across, the video's clock and the frames share a scale. Down, each frame has its own height
    for (const head of pick(root, `head-${way}`)) {
      const stops: Stop[] = SCENES.slice(1).map((s, i) => [
        playsAt(s.start),
        { transform: to((down ? TALL : WIDE)[i + 1][0] * 100) },
      ]);
      story.move(head, [
        [0, { transform: to(0), opacity: 0 }],
        [PLAY - 250, { opacity: 0 }, "ease-out"],
        [PLAY, { transform: to(0), opacity: 1 }],
        ...stops,
        [END, { transform: to(100), opacity: 1 }, "ease-out"],
        [END + 250, { transform: to(100), opacity: 0 }],
        [LOOP, { transform: to(100), opacity: 0 }],
      ]);
    }

    SCENES.forEach((s, i) => {
      const found = FOUND[i];
      const starts = playsAt(s.start);
      const ends = playsAt(s.end);

      for (const mark of pick(root, `mark-${way}-${i}`))
        story.move(mark, [
          [0, { opacity: 0 }],
          [found - 40, { opacity: 0 }, "ease-out"],
          [found + 80, { opacity: 1 }],
          ...gone,
        ]);

      // The beam pours out of its moment, again a window and its picture sliding apart. Until then it is
      // clear as well as out of the way: edges fall between pixels, and a thin slice would show
      const pour = (name: string, direction: 1 | -1) => {
        for (const part of pick(root, `${name}-${way}-${i}`))
          story.move(part, [
            [0, { transform: away(-100 * direction), opacity: 0 }],
            [found, { transform: away(-100 * direction), opacity: 0 }, OUT],
            [found + 30, { opacity: 1 }],
            [found + 360, { transform: away(0) }],
            [LOOP, { transform: away(0), opacity: 1 }],
          ]);
      };
      pour("beam", 1);
      pour("beam-picture", -1);

      // Bright as it lands and while its scene plays, quieter while another one does
      for (const light of pick(root, `light-${way}-${i}`)) {
        const stops: Stop[] = [
          [0, { opacity: 0.85 }],
          [PLAY - 250, { opacity: 0.85 }, "ease-out"],
        ];
        if (i > 0)
          stops.push(
            [PLAY + 50, { opacity: 0.4 }],
            [starts - 150, { opacity: 0.4 }, "ease-out"],
            [starts + 150, { opacity: 1 }],
          );
        else stops.push([PLAY + 50, { opacity: 1 }]);
        if (i < SCENES.length - 1)
          stops.push(
            [ends - 150, { opacity: 1 }, "ease-out"],
            [ends + 150, { opacity: 0.4 }],
            [END, { opacity: 0.4 }, "ease-out"],
            [END + 300, { opacity: 0.85 }],
          );
        else stops.push([END, { opacity: 1 }, "ease-out"], [END + 300, { opacity: 0.85 }]);
        const [, last] = stops[stops.length - 1];
        story.move(light, [
          ...stops,
          [CLEAR, last, "ease-out"],
          [CLEAR + 350, { opacity: 0 }],
          [LOOP, { opacity: 0 }],
        ]);
      }
    });
  }

  SCENES.forEach((s, i) => {
    const lands = FOUND[i] + LANDS;
    for (const shot of pick(root, `shot-${i}`))
      story.move(shot, [
        [0, { opacity: 0 }],
        [lands, { opacity: 0 }, OUT],
        [lands + 260, { opacity: 1 }],
        ...gone,
      ]);
    for (const words of pick(root, `words-${i}`))
      story.move(words, [
        [0, { transform: "translateY(12px)" }],
        [lands, { transform: "translateY(12px)" }, OUT],
        [lands + 360, { transform: "none" }],
        [LOOP, { transform: "none" }],
      ]);
    for (const glow of pick(root, `glow-${i}`)) {
      const on = playsAt(s.start);
      const off = playsAt(s.end);
      story.move(glow, [
        [0, { opacity: 0 }],
        [on - 150, { opacity: 0 }, "ease-out"],
        [on + 150, { opacity: 1 }],
        [off - 150, { opacity: 1 }, "ease-out"],
        [off + 150, { opacity: 0 }],
        [LOOP, { opacity: 0 }],
      ]);
    }
  });
  return story;
}

/**
 * Runs the story while the picture is on screen. The browser moves the parts. This only writes the two
 * numbers and tells React when a step begins, about six times a loop.
 */
function useStory(stopped: boolean, reduced: boolean) {
  const root = useRef<HTMLDivElement>(null);
  const length = useRef<HTMLElement>(null);
  const clockText = useRef<HTMLSpanElement>(null);
  const story = useRef<ReturnType<typeof direct> | null>(null);
  const halted = useRef(stopped);
  const sync = useRef<() => void>(() => {});
  const [scene, setScene] = useState(-1); // the one that is playing
  // What the page shows before the story starts, without scripts, and under reduced motion
  const [phase, setPhase] = useState<Phase>("done");

  useEffect(() => {
    const node = root.current;
    if (!node || reduced) return;
    const made = direct(node);
    story.current = made;
    let frame = 0;
    let visible = false;
    const write = (into: HTMLElement | null, text: string) => {
      // Changes the text in place. Replacing the node would make the browser restyle the whole page
      const words = into?.firstChild as Text | null | undefined;
      if (words && words.data !== text) words.data = text;
    };
    const show = () => {
      const t = made.now();
      const raw = t >= CLEAR + 350;
      write(length.current, clock(raw ? 0 : lengthAt(t)));
      const played = Math.min(1, Math.max(0, (t - PLAY) / (END - PLAY)));
      write(clockText.current, clock(Math.floor(played * VIDEO)));
      setPhase(phaseAt(t));
      const playing = t >= PLAY && t < END;
      setScene(playing ? SCENES.findIndex((s) => t < playsAt(s.end)) : -1);
    };
    const tick = () => {
      show();
      frame = requestAnimationFrame(tick);
    };
    sync.current = () => {
      cancelAnimationFrame(frame);
      if (visible && !halted.current) {
        made.play();
        tick();
      } else {
        made.pause();
        show();
      }
    };
    show();
    const seen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        sync.current();
      },
      { threshold: 0.4 },
    );
    seen.observe(node);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(frame);
      made.stop();
      story.current = null;
      sync.current = () => {};
      write(length.current, clock(VIDEO));
      setPhase("done");
      setScene(-1);
    };
  }, [reduced]);

  useEffect(() => {
    halted.current = stopped;
    sync.current();
  }, [stopped]);

  const press = () => {
    story.current?.seek(PRESS);
    sync.current();
  };
  return { root, length, clockText, phase, scene, press };
}

const LABEL = {
  raw: "Make video",
  near: "Make video",
  press: "Make video",
  cut: "Cutting",
  done: "Make it again",
  play: "Make it again",
};

function Reel() {
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const { root, length, clockText, phase, scene, press } = useStory(paused, reduced);
  const { name: agent, Logo } = AGENTS[0];

  return (
    <div ref={root} className="reel dkv" data-phase={phase}>
      <div className="reel__top">
        <p className="reel__length">
          <b>{"2 h 14 min"}</b>
          <span className="reel__agent">
            <Logo />
            {agent} session<span className="reel__more">, mostly waiting</span>
          </span>
        </p>
        {/* A real button: the story presses it, and so can a visitor */}
        <span className="reel__make">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              setPaused(false);
              press();
            }}
          >
            <ButtonBeam on={phase === "cut"} />
            {LABEL[phase]}
          </button>
          <span className="reel__cursor" aria-hidden="true">
            <MacPointer />
          </span>
        </span>
      </div>
      <div
        className="reel__picture"
        role="img"
        aria-label="One press turns a 2 h 14 min session into a 1:32 video. Five short moments are found, drawn to scale, and each becomes a scene: the prompt, two code changes, the tests passing and the result"
      >
        <div className="reel__session">
          {DRAWINGS.map(({ way, down, box, bars, unread }) => (
            <div key={way} data-way={way}>
              <svg viewBox={box} preserveAspectRatio="none" aria-hidden="true">
                <path className="reel__wait" d={bars} />
              </svg>
              {/* What the cut has not read yet, in a brighter ink over the same bars */}
              <div className="reel__unread" data-move={`unread-${way}`}>
                <svg
                  data-move={`unread-picture-${way}`}
                  viewBox={box}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path className="reel__wait" d={unread} />
                </svg>
              </div>
              {SCENES.map((s, i) => {
                const size = ((s.end - s.start) / SESSION) * 100;
                const start = `${s.at * 100 - size / 2}%`;
                return (
                  <i
                    key={s.name}
                    className="reel__mark"
                    data-move={`mark-${way}-${i}`}
                    style={{
                      ...lane(s),
                      ...(down
                        ? { top: start, height: `${size}%` }
                        : { left: start, width: `${size}%` }),
                    }}
                  />
                );
              })}
              <i className="reel__line" data-move={`line-${way}`} />
            </div>
          ))}
        </div>
        <div className="reel__beams">
          {DRAWINGS.map(({ way, down, box, frames }) => (
            <div key={way} data-way={way}>
              {SCENES.map((s, i) => (
                <div
                  key={s.name}
                  className="reel__beam"
                  style={lane(s)}
                  data-move={`beam-${way}-${i}`}
                >
                  <div data-move={`beam-picture-${way}-${i}`}>
                    <svg
                      data-move={`light-${way}-${i}`}
                      viewBox={box}
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      {/* In the picture's own units: a straight strand has no box of its own to measure */}
                      {[
                        { part: "light", stops: [0.5, 0.16, 0.05] },
                        { part: "strands", stops: [1, 0.62, 0.3] },
                      ].map(({ part, stops }) => (
                        <linearGradient
                          key={part}
                          id={`${part}-${way}-${i}`}
                          gradientUnits="userSpaceOnUse"
                          x1="0"
                          y1="0"
                          x2={down ? 100 : 0}
                          y2={down ? 0 : 100}
                        >
                          {stops.map((opacity, n) => (
                            <stop key={opacity} offset={n / 2} stopOpacity={opacity} />
                          ))}
                        </linearGradient>
                      ))}
                      <path d={beam(s, frames[i], down).light} fill={`url(#light-${way}-${i})`} />
                      <path
                        className="reel__strands"
                        d={beam(s, frames[i], down).strands}
                        stroke={`url(#strands-${way}-${i})`}
                      />
                    </svg>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="reel__film">
          {SCENES.map((s, i) => (
            <div
              key={s.name}
              className="reel__frame"
              style={{ ...lane(s), "--wide": s.end - s.start, "--tall": s.tall } as CSSProperties}
            >
              {/* The frame is empty until this lands on it */}
              <div className="reel__shot" data-move={`shot-${i}`}>
                <i className="reel__glow" data-move={`glow-${i}`} />
                <div className="reel__words" data-move={`words-${i}`}>
                  <p className="reel__name">
                    <span>{s.name}</span>
                    <small>{clock(s.start)}</small>
                  </p>
                  {s.shot}
                </div>
              </div>
            </div>
          ))}
          <FrameBeam
            wide={paused || scene < 0 ? null : WIDE[scene]}
            tall={paused || scene < 0 ? null : TALL[scene]}
            style={scene < 0 ? undefined : lane(SCENES[scene])}
          />
          <i className="reel__head" data-way="across" data-move="head-across" />
          <i className="reel__head" data-way="down" data-move="head-down" />
        </div>
      </div>
      <div className="reel__foot">
        <p className="reel__length">
          <b ref={length}>{clock(VIDEO)}</b>
          {phase === "done" || phase === "play" ? "Video, ready to export" : "Your video"}
        </p>
        <span className="reel__clock" aria-hidden="true">
          <span ref={clockText}>{clock(0)}</span> / {clock(VIDEO)}
        </span>
        <PauseButton what="video" paused={paused} onToggle={() => setPaused(!paused)} />
      </div>
    </div>
  );
}

const HEADING = "Turn AI coding sessions into videos, fast";

/**
 * The words rise into place once, on their own clock, when the heading comes into view. They are never
 * tied to the scrollbar: a mouse wheel moves in steps, and the words would jump with it.
 */
function useEntrance() {
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = heading.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Already on screen, so it has been read. Hiding it now would be a blink
    if (node.getBoundingClientRect().top < window.innerHeight) return;
    const parts = [...node.querySelectorAll(".say__word"), ...node.querySelectorAll(".say__sub")];
    const rise = parts.map((part, i) => {
      const animation = part.animate(
        [
          { opacity: 0, transform: "translateY(24px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 600, delay: i * 55, easing: OUT, fill: "backwards" },
      );
      animation.pause();
      return animation;
    });
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        for (const animation of rise) animation.play();
        seen.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    seen.observe(node);
    return () => {
      seen.disconnect();
      for (const animation of rise) animation.cancel();
    };
  }, []);
  return heading;
}

export function Statement() {
  const heading = useEntrance();
  return (
    <section className="section" id="statement" aria-labelledby="statement-h">
      <div className="wrap">
        <div ref={heading}>
          <h2 className="say" id="statement-h">
            {HEADING.split(" ").map((word, i) => (
              <Fragment key={word}>
                {i > 0 && " "}
                <span className="say__word">{word}</span>
              </Fragment>
            ))}
          </h2>
          <p className="say__sub">
            Press once. Diffreel keeps the prompt, the change and the proof, and cuts the hours of
            waiting. There is nothing to record.
          </p>
        </div>
        <Reel />
      </div>
    </section>
  );
}
