import type { ReactNode } from "react";
import { Scene, type SceneId } from "./scenes";
import "./timeline.css";

/*
  The editor's timeline, shared by the hero and the live demo. Three lanes: the video, its voice and its
  captions. Everything on it is one part, the clip. What a clip is shows in what it holds (frames, a sound
  or words), so it needs no colour code and no lane of its own.
*/

/** The whole width in seconds */
const SPAN = 92;

export type VideoClip = {
  scene: SceneId;
  name: string;
  from: number;
  to: number;
  /** The scene's own length, when the clip plays it faster than that */
  length?: number;
};
export type SoundClip = { from: number; to: number };
export type CaptionClip = { text: string; from: number; to: number };

type Props = {
  video: VideoClip[];
  voice: SoundClip[];
  captions: CaptionClip[];
  /** The playhead, in seconds */
  t: number;
  /** Seconds between labels on the ruler */
  step: number;
  /** Seconds one small frame covers, which is its width on this timeline */
  frame: number;
  selected?: SceneId;
  playing?: boolean;
  /** What lies over the lanes: the playhead's control */
  children?: ReactNode;
};

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Timeline(props: Props) {
  const { video, voice, captions, t, step, frame, selected, playing, children } = props;
  const now = (clip: SoundClip) => (t >= clip.from && t < clip.to ? " is-now" : "");
  const span = ({ from, to }: SoundClip) => ({ "--s": from, "--e": to });
  const labels = Array.from({ length: Math.ceil(SPAN / step) }, (_, i) => i * step);

  return (
    <div className="tl">
      <div className="tl__names" aria-hidden="true">
        <span>Video</span>
        <span>Voice</span>
        <span>Captions</span>
      </div>
      <div className="tl__lanes">
        <div
          role="img"
          aria-label="Three lanes: the video's five scenes, the voice and the captions"
        >
          <div className="tl__ruler">
            {labels.map((s) => (
              <span key={s} style={{ "--s": s }}>
                {clock(s)}
              </span>
            ))}
          </div>
          <div className="tl__lane tl__lane--video">
            {video.map((clip) => (
              <div
                key={clip.scene}
                className={`tl__clip${now(clip)}`}
                data-selected={selected === clip.scene || undefined}
                style={span(clip)}
              >
                <div className="tl__face">
                  <b>{clip.name}</b>
                  <Film
                    scene={clip.scene}
                    seconds={clip.length ?? clip.to - clip.from}
                    frame={frame}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="tl__lane tl__lane--voice">
            {voice.map((clip, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the clips never change order
              <div key={i} className={`tl__clip${now(clip)}`} style={span(clip)}>
                <div className="tl__face">
                  <Sound seed={i} />
                </div>
              </div>
            ))}
          </div>
          <div className="tl__lane tl__lane--captions">
            {captions.map((clip) => (
              <div
                key={clip.text}
                className={`tl__clip${now(clip)}`}
                data-say={clip.text}
                style={span(clip)}
              >
                <div className="tl__face">
                  <b>{clip.text}</b>
                </div>
              </div>
            ))}
          </div>
        </div>
        {children}
        <span
          className="tl__head"
          style={{ "--t": t }}
          data-playing={playing || undefined}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

/** The scene's own frames in a row, each as it looks at that second */
function Film({ scene, seconds, frame }: { scene: SceneId; seconds: number; frame: number }) {
  const frames = Array.from({ length: Math.ceil(seconds / frame) }, (_, i) => i);
  return (
    <div className="tl__film">
      {frames.map((i) => (
        <div key={i} className="tl__frame">
          <Scene id={scene} still={Math.min(seconds, (i + 1) * frame)} />
        </div>
      ))}
    </div>
  );
}

const PITCH = 2;
const SAMPLES = 160;

/** A voice at this zoom: one line about every syllable, loud and soft, with a breath between phrases */
function speech(seed: number) {
  let n = seed * 7919 + 17;
  const random = () => {
    n = (n * 1103515245 + 12345) % 2147483648;
    return n / 2147483648;
  };
  let left = 0;
  let breath = 0;
  let length = 1;
  let path = "";
  for (let i = 0; i < SAMPLES; i++) {
    if (left === 0 && breath === 0) {
      length = 12 + Math.round(random() * 20);
      left = length;
      breath = 2 + Math.round(random() * 3);
    }
    let level = 0.04;
    if (left > 0) {
      // A phrase starts firmly and trails off
      const into = 1 - left / length;
      const shape = Math.min(1, into * 6 + 0.35) * (1 - into * 0.55);
      level = Math.max(0.08, shape * (0.2 + 0.8 * random() ** 1.4));
      left--;
    } else breath--;
    const half = Math.round(level * 48);
    path += `M${i * PITCH + 1} ${50 - half}V${50 + half}`;
  }
  return path;
}
const VOICES = [0, 1, 2, 3, 4].map(speech);

function Sound({ seed }: { seed: number }) {
  return (
    <svg
      className="tl__sound"
      viewBox={`0 0 ${SAMPLES * PITCH} 100`}
      width={SAMPLES * PITCH}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={VOICES[seed % VOICES.length]} />
    </svg>
  );
}
