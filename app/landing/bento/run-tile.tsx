import { CheckTickCircleIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { EDITOR_LOOK } from "../look";
import { Picture, Tile } from "./tile";

const COMMAND = "npm test webhooks";
const FILES = [
  ["deliver", "4 tests", "212 ms"],
  ["backoff", "6 tests", "94 ms"],
  ["queue", "11 tests", "655 ms"],
  ["sign", "3 tests", "41 ms"],
];

type S = { command: string; files: number; done: boolean };

export function RunTile() {
  return (
    <Tile
      id="runs"
      title="Turns a test log into video"
      text="The command, its output and Passed or Failed play back as real text."
    >
      <Picture<S>
        from={{ command: "", files: 0, done: false }}
        to={{ command: COMMAND, files: FILES.length, done: true }}
        theme="dark"
        tokens={EDITOR_LOOK}
        play={async (a) => {
          await a.wait(400);
          await a.type("command", COMMAND, { interval: 45 });
          await a.wait(350);
          for (let files = 1; files <= FILES.length; files++) {
            a.put({ files });
            await a.wait(files === 3 ? 620 : 260);
          }
          a.put({ done: true });
        }}
      >
        {(s) => (
          <div className="bt-run">
            <div className="bt-run__command">
              <i>$</i> {s.command}
              {!s.done && <span className="bt-caret" />}
            </div>
            <ul>
              {FILES.map(([name, tests, time], i) => (
                <li key={name} data-on={i < s.files || undefined}>
                  <PikaIcon icon={CheckTickCircleIcon} size={16} />
                  <span>{name}</span>
                  <span>{tests}</span>
                  <span>{time}</span>
                </li>
              ))}
            </ul>
            <div className="bt-run__total" data-on={s.done || undefined}>
              24 passed <small>in 2.1 s</small>
            </div>
          </div>
        )}
      </Picture>
    </Tile>
  );
}
