import { Code } from "../../stageshow/code";
import { Window } from "../../stageshow/window";
import { EDITOR_LOOK } from "../look";
import { Picture, Tile } from "./tile";

const ADDED = [
  "  const wait = 2 ** tries;",
  "  const spread = Math.random();",
  "  return Math.min(wait + spread, 30);",
];
const AFTER = [
  "}",
  "",
  "export async function pause(tries) {",
  "  await sleep(backoff(tries) * 1000);",
  "}",
  "",
  "export function isLast(tries) {",
  "  return tries === 5;",
  "}",
];

type S = { one: string; two: string; three: string; line: number };
const from: S = { one: "", two: "", three: "", line: 0 };
const to: S = { one: ADDED[0], two: ADDED[1], three: ADDED[2], line: 0 };

export function CodeTile() {
  return (
    <Tile
      id="diffs"
      title="Turns a diff into typed code"
      text="A changed file in your session becomes lines that type in, at a speed people can read."
      fade
    >
      <Picture<S>
        from={from}
        to={to}
        theme="dark"
        tokens={EDITOR_LOOK}
        play={async (a) => {
          await a.wait(350);
          for (const [i, key] of (["one", "two", "three"] as const).entries()) {
            a.put({ line: i + 1 });
            await a.type(key, ADDED[i], { interval: 30 });
            await a.wait(220);
          }
          a.put({ line: 0 });
        }}
      >
        {(s) => {
          const typed = [s.one, s.two, s.three];
          return (
            <Window title="backoff.ts" lights="grey" className="bt-window" toolbar={<span />}>
              <div className="bt-code" data-typing={s.line || undefined}>
                <Code
                  highlight={false}
                  lines={[
                    "export function backoff(tries) {",
                    { text: "  return 1;", kind: "del" },
                    ...typed.map((text, i) => ({
                      text,
                      kind: text || s.line === i + 1 ? ("add" as const) : undefined,
                    })),
                    ...AFTER,
                  ]}
                />
              </div>
            </Window>
          );
        }}
      </Picture>
    </Tile>
  );
}
