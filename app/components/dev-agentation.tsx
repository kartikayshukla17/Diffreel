import { type ComponentType, useEffect, useState } from "react";

type AgentationProps = { appName?: string };

/**
 * Agentation feedback toolbar, development only. It loads in the browser after hydration, so it never
 * runs on the server, and `import.meta.env.DEV` lets Vite drop it from production bundles.
 * Copy mode: there is no `endpoint`, so notes stay in this browser until copied.
 */
export function DevAgentation() {
  const [Toolbar, setToolbar] = useState<ComponentType<AgentationProps> | null>(null);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    let alive = true;
    import("agentation").then((m) => {
      if (alive) setToolbar(() => m.Agentation);
    });
    return () => {
      alive = false;
    };
  }, []);

  return Toolbar ? <Toolbar appName="Diffreel" /> : null;
}
