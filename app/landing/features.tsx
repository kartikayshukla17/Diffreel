import { CodeTile } from "./bento/code-tile";
import { CutTile } from "./bento/cut-tile";
import { KeyTile } from "./bento/key-tile";
import { RunTile } from "./bento/run-tile";
import { SizeTile } from "./bento/size-tile";
import { VoiceTile } from "./bento/voice-tile";
import "./bento/bento.css";

export function Features() {
  return (
    <section className="section" id="features" aria-labelledby="features-h">
      <div className="wrap">
        <div className="section-head">
          <h2 id="features-h">
            Code, tests and results on video.{" "}
            <span className="section-head__more muted">
              Each tile shows a session turning into video.
            </span>
          </h2>
        </div>
        <div className="bento ed">
          <CodeTile />
          <CutTile />
          <VoiceTile />
          <SizeTile />
          <RunTile />
          <KeyTile />
        </div>
      </div>
    </section>
  );
}
