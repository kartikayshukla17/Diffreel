import type { ReactNode } from "react";

/*
  The example video's five scenes, written once. The editor plays them on its screen, and both timelines
  (the hero's and the editor's) show them as small frames, so a clip always holds what it plays.
*/

export type SceneId = "prompt" | "deliver" | "backoff" | "tests" | "result";

type Line = {
  text: ReactNode;
  kind?: "add" | "del" | "dim";
  /** Seconds into the scene when the line shows. Without it the line is there from the start */
  at?: number;
};

type Scene = { file?: string; say?: string; lines?: Line[] };

const pass = (text: string) => (
  <>
    <b className="sc__ok">pass</b>
    {`  ${text}`}
  </>
);
const tried = (n: number) => (
  <>
    {`order.paid   try ${n}   `}
    <b className="sc__bad">500</b>
  </>
);

export const SCENES: Record<SceneId, Scene> = {
  prompt: {
    say: "Failed webhooks retry instantly and flood the server. Add a wait between tries.",
  },
  deliver: {
    file: "src/webhooks/deliver.ts",
    lines: [
      { text: "async function deliver(hook, attempt = 0) {" },
      { text: "  const res = await post(hook.url, hook.body);" },
      { text: "  if (res.ok) return res;" },
      { text: "- return deliver(hook);", kind: "del", at: 4 },
      { text: "+ if (attempt === 5) throw new GaveUp(hook.id);", kind: "add", at: 8 },
      { text: "+ await sleep(backoff(attempt));", kind: "add", at: 13 },
      { text: "+ return deliver(hook, attempt + 1);", kind: "add", at: 18 },
      { text: "}" },
    ],
  },
  backoff: {
    file: "src/webhooks/backoff.ts",
    lines: [
      { text: "+ // 1 s, then 2 s, 4 s, 8 s", kind: "add" },
      { text: "+ export function backoff(attempt) {", kind: "add", at: 1 },
      { text: "+   return 1000 * 2 ** attempt;", kind: "add", at: 3 },
      { text: "+ }", kind: "add", at: 3 },
      { text: "", at: 6 },
      { text: "+ export function sleep(ms) {", kind: "add", at: 6 },
      { text: "+   return new Promise((done) => setTimeout(done, ms));", kind: "add", at: 8 },
      { text: "+ }", kind: "add", at: 8 },
    ],
  },
  tests: {
    file: "Terminal",
    lines: [
      { text: "$ npm test webhooks" },
      { text: pass("delivers on the first try"), at: 2 },
      { text: pass("waits before the second try"), at: 4 },
      { text: pass("doubles the wait each time"), at: 7 },
      { text: pass("gives up after five tries"), at: 10 },
      { text: "", at: 13 },
      {
        text: (
          <>
            {"4 passed "}
            <span className="sc__dim">in 2.1 s</span>
          </>
        ),
        at: 13,
      },
    ],
  },
  result: {
    file: "localhost:3000/deliveries",
    lines: [
      { text: tried(1) },
      { text: "             wait 1 s", kind: "dim", at: 3 },
      { text: tried(2), at: 5 },
      { text: "             wait 2 s", kind: "dim", at: 8 },
      {
        text: (
          <>
            {"order.paid   try 3   "}
            <b className="sc__ok">{"200  delivered"}</b>
          </>
        ),
        at: 10,
      },
    ],
  },
};

const KIND = { add: "sc__l is-add", del: "sc__l is-del", dim: "sc__l sc__dim" };

type Props = {
  id: SceneId;
  /** The editor's screen: when the scene starts in the video. The player shows each line at its time */
  start?: number;
  /** On the screen before the player has loaded */
  on?: boolean;
  /** A still frame: how many seconds into the scene it is */
  still?: number;
};

export function Scene({ id, start, on, still }: Props) {
  const { file, say, lines = [] } = SCENES[id];
  const played = start !== undefined ? { "data-shot": id, "data-from": start } : undefined;
  if (say) {
    return (
      <div className={`sc sc--say${on ? " is-on" : ""}`} {...played}>
        <small>The prompt</small>
        {say}
      </div>
    );
  }
  return (
    <div className={`sc${on ? " is-on" : ""}`} {...played}>
      <p className="sc__file">{file}</p>
      {lines.map(({ text, kind, at = 0 }, i) => (
        <span
          // biome-ignore lint/suspicious/noArrayIndexKey: the lines never change order
          key={i}
          className={`${kind ? KIND[kind] : "sc__l"}${still !== undefined && at > still ? " is-off" : ""}`}
          data-at={start !== undefined && at ? start + at : undefined}
        >
          {text}
        </span>
      ))}
    </div>
  );
}
