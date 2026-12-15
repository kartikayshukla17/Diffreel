import { ButtonBeam } from "./button-beam";
import { HeroDemo } from "./hero-demo/hero-demo";
import { HeroRidges } from "./hero-ridges";
import { usePaused } from "./touch";
import { WorksWith } from "./works-with";
import "./hero.css";

export function Hero() {
  // One button stops everything in the hero that moves by itself, and the lights on the rest of the page
  const [paused, toggle] = usePaused();

  return (
    <section className="hero hero--editor" data-enter="" aria-labelledby="hero-h">
      <HeroRidges paused={paused} />
      <div className="wrap">
        <div className="hero-text">
          <div className="hero__text">
            <h1 id="hero-h">Video editor for AI coding sessions</h1>
            <p className="hero__lead">
              Open a session from your coding agent and Diffreel cuts it into a short video: your
              prompt, the code change, the test run and the result.
            </p>
            <div className="btn-row">
              <a className="btn btn--primary" href="#waitlist">
                <ButtonBeam outside />
                Join the waitlist
              </a>
              <a className="btn btn--secondary" href="#editor">
                <ButtonBeam />
                Try the editor
              </a>
            </div>
            <WorksWith paused={paused} />
            <p className="hero__proof">Exports MP4 in 3 sizes: 16:9, 1:1 and 9:16.</p>
          </div>
          <div className="hero__art">
            <HeroDemo paused={paused} onToggle={toggle} />
          </div>
        </div>
      </div>
    </section>
  );
}
