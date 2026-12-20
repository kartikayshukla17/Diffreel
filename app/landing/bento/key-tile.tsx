import { LockCloseSolidIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { PAGE_LOOK } from "../look";
import { Picture, Tile } from "./tile";

/** A name and either its value, or how wide the cover over it is. The real value is never drawn. */
const LINES: [string, string | number][] = [
  ["PORT", "3000"],
  ["STRIPE_KEY", 58],
  ["DATABASE_URL", 72],
  ["WEBHOOK_SECRET", 44],
  ["MAX_TRIES", "5"],
  ["LOG_LEVEL", "info"],
];

type S = { covered: number };

export function KeyTile() {
  return (
    <Tile
      id="keys"
      title="Hides keys and tokens"
      text="Secrets in the session are covered before the first frame is drawn."
      fade
    >
      <Picture<S>
        from={{ covered: 0 }}
        to={{ covered: LINES.length }}
        tokens={PAGE_LOOK}
        play={async (a) => {
          await a.wait(450);
          for (let covered = 1; covered <= LINES.length; covered++) {
            a.put({ covered });
            await a.wait(160);
          }
        }}
      >
        {({ covered }) => (
          <div className="bt-keys">
            <div className="bt-keys__bar">
              <span>.env</span>
              <span>3 values hidden</span>
            </div>
            <dl>
              {LINES.map(([name, value], i) => (
                <div key={name}>
                  <dt>{name}=</dt>
                  <dd>
                    {typeof value === "string" ? (
                      value
                    ) : (
                      // A faint bar stands for the value until the cover reaches it; the value itself is never drawn
                      <span className="bt-secret" style={{ "--w": `${value}%` }}>
                        <span className="bt-cover" data-on={i < covered || undefined}>
                          <PikaIcon icon={LockCloseSolidIcon} size={14} />
                        </span>
                      </span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Picture>
    </Tile>
  );
}
