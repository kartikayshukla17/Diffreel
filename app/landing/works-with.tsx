import { useEffect, useState } from "react";
import { AGENTS } from "./agent-logos";

/*
  "Works with" stays still while the agent beside it changes, because all five do not fit on one line of
  the hero's narrow column. Under reduced motion all five are shown at once (hero.css).
*/

const HOLD = 2200;

export function WorksWith({ paused }: { paused: boolean }) {
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTurn((t) => t + 1), HOLD);
    return () => clearInterval(timer);
  }, [paused]);

  const now = turn % AGENTS.length;
  const before = turn > 0 ? (turn - 1) % AGENTS.length : -1;

  return (
    <div className="works">
      <p className="sr-only">Works with Claude Code, Cursor, Codex, Devin and Kiro.</p>
      <span className="works__label" aria-hidden="true">
        Works with
      </span>
      <span className="works__names" aria-hidden="true">
        {AGENTS.map(({ name, Logo }, i) => (
          <span
            key={name}
            className="works__name"
            data-state={i === now ? "on" : i === before ? "out" : undefined}
          >
            <Logo />
            {name}
          </span>
        ))}
      </span>
    </div>
  );
}
