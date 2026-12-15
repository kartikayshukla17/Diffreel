import type { CSSProperties } from "react";
import { BorderBeam } from "./border-beam";
import { LINE } from "./button-beam";

// The scene sets the corners: only the outer two of the film are round
const CORNERS = `
[data-beam="{id}"], [data-beam="{id}"]::after { border-radius: var(--corners, 0) !important; }`;

type FrameBeamProps = {
  /** Where the playing scene lies, 0 to 1. Null when none plays */
  wide: number[] | null;
  tall: number[] | null;
  style?: CSSProperties;
};

const percent = (n: number) => `${n * 100}%`;

/**
 * Light going round the scene that is playing (border-beam, from Libraries.dev), in the scene's own
 * colour. There is one for the whole film and it moves from scene to scene, because each new beam adds
 * a stylesheet, and that makes the browser restyle the whole page.
 */
export function FrameBeam({ wide, tall, style }: FrameBeamProps) {
  const place = {
    "--x": percent(wide?.[0] ?? 0),
    "--w": percent(wide ? wide[1] - wide[0] : 1),
    "--y": percent(tall?.[0] ?? 0),
    "--h": percent(tall ? tall[1] - tall[0] : 1),
  } as CSSProperties;
  const end = wide?.[0] === 0 ? "first" : wide?.[1] === 1 ? "last" : undefined;

  return (
    <span className="reel__edge" data-end={end} style={{ ...place, ...style }} aria-hidden="true">
      <BorderBeam
        size="sm"
        active={wide !== null}
        colorVariant="mono"
        theme="dark"
        borderRadius={12}
        duration={3.2}
        css={LINE + CORNERS}
      >
        <i />
      </BorderBeam>
    </span>
  );
}
