import type { BorderBeamProps } from "border-beam";
import { lazy } from "react";
import { Later } from "./later";

const Beam = lazy(async () => ({ default: (await import("border-beam")).BorderBeam }));

export function BorderBeam(props: BorderBeamProps) {
  return (
    <Later>
      <Beam {...props} />
    </Later>
  );
}
