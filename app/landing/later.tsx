import { type ReactNode, Suspense, useEffect, useState } from "react";

/**
 * Holds lazy() parts back until the page works, so their code never slows the first screen.
 * Only for decoration: until it arrives there is nothing in its place.
 */
export function Later({ children }: { children: ReactNode }) {
  const [started, setStarted] = useState(false);
  useEffect(() => setStarted(true), []);
  return started && <Suspense fallback={null}>{children}</Suspense>;
}
