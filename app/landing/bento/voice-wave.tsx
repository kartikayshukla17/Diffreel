import { type RefObject, useEffect, useRef } from "react";

import { useReducedMotion } from "../../stageshow/reduced-motion";

const PITCH = 6; // from one bar to the next
const BAR = 3;
const STEP = 55; // ms for a bar to move one place out
const MIC = 44; // the room the microphone takes, from the centre

/** No sound is used. Syllables, a slower phrase and a little grain, which is how speech looks */
function speech(t: number) {
  const syllable = Math.abs(Math.sin(t * 8.1)) ** 1.4;
  const phrase = 0.72 + 0.28 * Math.sin(t * 2.3 + 1);
  const grain = 0.75 + 0.25 * Math.sin(t * 47);
  return Math.min(1, 0.12 + syllable * phrase * grain);
}

/**
 * The voice, leaving the microphone on both sides. The newest sound is next to the microphone and
 * moves outward, so switching it on lets in the room, then the voice, and switching it off lets the
 * line go quiet.
 * In a stage that stands still it draws one moment of speech.
 * What it hears, 0 to 1, also goes into `level`, so the glow behind it answers the same voice.
 */
type Props = { sound: "none" | "room" | "voice"; level: RefObject<number> };

export function VoiceWave({ sound, level }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef(sound);
  const still = useReducedMotion();
  live.current = sound;

  useEffect(() => {
    const node = canvas.current;
    const c = node?.getContext("2d");
    if (!node || !c) return;
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let part = 0; // how far the bars are on their way to the next place, 0 to 1
    const past = Array.from({ length: 120 }, (_, i) => (still ? speech(i * 0.055) : 0));

    const draw = () => {
      const scale = devicePixelRatio || 1;
      c.setTransform(scale, 0, 0, scale, 0, 0);
      c.clearRect(0, 0, width, height);
      c.fillStyle = getComputedStyle(node).color; // follows the palette and the mode
      const room = width / 2 - MIC;
      for (let i = 0; i < past.length; i++) {
        const out = (i + part) * PITCH;
        if (out > room) break;
        const far = out / room;
        // A bar grows as it leaves the microphone, and the line sinks and fades toward the edges
        const size = past[i] * (1 - far * 0.55) * (i === 0 ? part : 1);
        const tall = BAR + size * (height - BAR);
        c.globalAlpha = (0.3 + 0.7 * Math.min(1, size * 2.5)) * (1 - far) ** 0.6;
        for (const x of [width / 2 + MIC + out, width / 2 - MIC - out]) {
          c.beginPath();
          c.roundRect(x - BAR / 2, (height - tall) / 2, BAR, tall, BAR / 2);
          c.fill();
        }
      }
    };
    const tick = (now: number) => {
      if (last) part += Math.min(now - last, 100) / STEP;
      last = now;
      while (part >= 1) {
        part -= 1;
        const heard = { none: 0, room: 0.04 + Math.random() * 0.1, voice: speech(now / 1000) };
        level.current = heard[live.current];
        past.unshift(level.current);
        past.pop();
      }
      draw();
      frame = requestAnimationFrame(tick);
    };

    const size = new ResizeObserver(() => {
      width = node.clientWidth;
      height = node.clientHeight;
      const scale = devicePixelRatio || 1;
      node.width = width * scale;
      node.height = height * scale;
      draw();
    });
    size.observe(node);
    // A still drawing has no next frame to pick up a new theme, so it is told
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributeFilter: ["data-mode", "data-palette"] });
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting && !still) frame = requestAnimationFrame(tick);
    });
    view.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      theme.disconnect();
      view.disconnect();
    };
  }, [still, level]);

  return <canvas ref={canvas} className="bt-wave" />;
}
