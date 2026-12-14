import "react";

declare module "react" {
  // Lets JSX set CSS custom properties: style={{ "--t": 38 }}
  interface CSSProperties {
    [name: `--${string}`]: string | number | undefined;
  }
}
