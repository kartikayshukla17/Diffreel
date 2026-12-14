import { MicOnIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { useCallback, useRef, useState } from "react";
import { VoiceBeam } from "voice-glow";

import type { Act } from "../../stageshow/act";
import { Stream } from "../../stageshow/motion";
import { PAGE_LOOK } from "../look";
import { useTheme } from "../theme";
import { PauseButton, Picture, Tile } from "./tile";
import { VoiceWave } from "./voice-wave";

const LINE = "If a webhook fails, we wait, then try again. After five tries, we stop.";
const WORDS = LINE.split(" ");

/**
 * The palette's tint and a step of it toward the ground: [tint, step] for light mode, then for dark.
 * The glow is drawn on a canvas and cannot read theme.css, so a tint changed there changes here too.
 */
const GLOW = {
  ink: { light: ["#0b57d0", "#a0bef1"], dark: ["#5a97ff", "#2e456e"] },
  sky: { light: ["#0b57d0", "#a0bef1"], dark: ["#5a97ff", "#2d456f"] },
  lagoon: { light: ["#0a6b78", "#a5c2c7"], dark: ["#4cc4d2", "#28575d"] },
  honey: { light: ["#f6b333", "#fde0b4"], dark: ["#f6b333", "#6b5021"] },
};

type S = { words: number; mic: "off" | "pressed" | "on" };

// Out here so that pausing does not hand the stage a new script
const play = async (a: Act<S>) => {
  await a.wait(900);
  a.put({ mic: "pressed" });
  await a.wait(140);
  a.put({ mic: "on" });
  // Someone switches it on, takes a breath, then talks. The words follow the voice
  await a.wait(650);
  for (const [i, word] of WORDS.entries()) {
    a.put({ words: i + 1 });
    await a.wait(/[,.]$/.test(word) ? 420 : 230);
  }
  await a.wait(350);
  a.put({ mic: "pressed" });
  await a.wait(140);
  a.put({ mic: "off" });
  await a.wait(3200);
  a.put({ words: 0 });
  await a.wait(500);
};

export function VoiceTile() {
  const { palette, shown } = useTheme();
  const [strong, soft] = GLOW[palette][shown];
  const [paused, setPaused] = useState(false);
  const voice = useRef(0);
  const level = useCallback(() => voice.current, []);
  return (
    <Tile
      id="voice"
      title="Adds a voiceover"
      text="A spoken line explains each change. Edit it like text."
      control={<PauseButton what="voiceover" paused={paused} onToggle={() => setPaused(!paused)} />}
    >
      <Picture<S>
        from={{ words: 0, mic: "off" }}
        to={{ words: WORDS.length, mic: "on" }}
        loop
        paused={paused}
        tokens={PAGE_LOOK}
        play={play}
      >
        {({ words, mic }) => (
          <div className="bt-voice" data-mic={mic}>
            {/* Behind the words and the microphone. Silent, it draws nothing */}
            <VoiceBeam
              level={level}
              theme={shown}
              paused={paused}
              colors={[strong, soft, strong, soft, strong, soft, strong]}
              bandColors={{
                core: shown === "dark" ? "#ffffff" : strong,
                above: soft,
                mid: strong,
                below: soft,
              }}
              staticColors
              scale={1.4}
              // Quick up and slower down, so it rises on each word and does not flicker between them
              attack={0.14}
              release={0.5}
              idle={0}
              bandAberration={0}
              className="bt-glow"
            >
              <div className="bt-glow__card" />
            </VoiceBeam>
            <Stream text={LINE} count={words} />
            <div className="bt-voice__foot">
              <VoiceWave sound={mic !== "on" ? "none" : words ? "voice" : "room"} level={voice} />
              <span className="bt-mic" data-mic={mic}>
                <PikaIcon icon={MicOnIcon} size={24} />
              </span>
            </div>
          </div>
        )}
      </Picture>
    </Tile>
  );
}
