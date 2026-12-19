// The panel beside the player. It lists every change, by the agent or by
// hand, newest first, with undo. Selecting a clip swaps it for that clip's
// details, where it can be moved, trimmed, split or removed from the keyboard.
// The secrets the video hides get their own list here too.

import { DeleteDustbin01Icon, EyeOffIcon, EyeOnIcon } from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { type FormEvent, useEffect, useState } from "react";
import { label, time } from "../core/edit.ts";
import type { SecretKind } from "../core/secrets.ts";
import type { Clip, Project } from "../core/types.ts";
import { clock } from "./clock.ts";
import type { Answer, EditorState } from "./state.ts";

const LANE_NAMES: Record<string, string> = {
  chat: "Chat",
  code: "Code",
  terminal: "Terminal",
  browser: "Browser",
  voice: "Voice",
  captions: "Caption",
};

/** "2 min ago", from an ISO time. */
function ago(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (Number.isNaN(seconds)) return "";
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}\u00a0min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}\u00a0h ago` : new Date(iso).toLocaleDateString();
}

function useNow(every: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [every]);
  return now;
}

interface ChangesProps {
  state: EditorState;
  onStep(which: "undo" | "redo"): void;
}

export function Changes({ state, onStep }: ChangesProps) {
  const now = useNow(30_000);
  const canUndo = state.changes.length > 0;
  return (
    <section className="panel" aria-labelledby="panel-title">
      <header className="panel__head">
        <h2 id="panel-title">Changes</h2>
        <div className="panel__actions">
          <button type="button" className="btn" disabled={!canUndo} onClick={() => onStep("undo")}>
            Undo
          </button>
          <button
            type="button"
            className="btn"
            disabled={!state.canRedo}
            onClick={() => onStep("redo")}
          >
            Redo
          </button>
        </div>
      </header>
      {canUndo ? (
        <ol className="changes">
          {state.changes.map((change) => (
            <li key={`${change.at} ${change.note}`} className="change">
              <p>{change.note}</p>
              <time dateTime={change.at}>{ago(change.at, now)}</time>
            </li>
          ))}
        </ol>
      ) : (
        <div className="panel__empty">
          <p className="panel__empty-title">No changes yet</p>
          <p>
            Ask your agent to change the video, or drag a clip. Every change shows here and can be
            undone.
          </p>
        </div>
      )}
    </section>
  );
}

const KIND_NAMES: Record<SecretKind, string> = {
  key: "Key",
  "env value": "Private setting",
  "random string": "Random string",
  email: "Email",
  "home folder": "Home folder name",
};

interface SecretsProps {
  state: EditorState;
  onEdit(body: object): Promise<Answer>;
  /** Called while the list is on screen and something on it is new. */
  onSeen(): void;
  onShowClip(id: string): void;
  onClose(): void;
}

export function Secrets({ state, onEdit, onSeen, onShowClip, onClose }: SecretsProps) {
  // Being on screen is being seen: the same as running diffreel secrets.
  useEffect(() => {
    if (state.unseen) onSeen();
  }, [state.unseen, onSeen]);
  const hidden = state.secrets.filter((each) => !each.allowed).length;
  return (
    <section className="panel" aria-labelledby="panel-title">
      <header className="panel__head">
        <h2 id="panel-title">Secrets</h2>
        <button type="button" className="btn btn--quiet" onClick={onClose}>
          Back to changes
        </button>
      </header>
      {state.secrets.length ? (
        <>
          <p className="panel__intro">
            {hidden === state.secrets.length
              ? "Each is drawn as dots in the video. Let one through only if it's safe to show."
              : `${hidden} of ${state.secrets.length} drawn as dots. The rest show as they are.`}
          </p>
          <ul className="secrets">
            {state.secrets.map((secret) => (
              <li key={secret.id} className="secret">
                <div className="secret__what">
                  <p>{KIND_NAMES[secret.kind]}</p>
                  <code>{secret.preview}</code>
                </div>
                <p className="secret__state">
                  <PikaIcon icon={secret.allowed ? EyeOnIcon : EyeOffIcon} size={16} />
                  {secret.allowed ? "Shown as it is" : "Drawn as dots"}
                </p>
                <p className="secret__where">
                  In{" "}
                  {secret.clips.map((id, n) => (
                    <span key={id}>
                      {n ? ", " : ""}
                      <button type="button" className="link" onClick={() => onShowClip(id)}>
                        {id}
                      </button>
                    </span>
                  ))}
                </p>
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    onEdit({ edit: secret.allowed ? "hide" : "allow", secret: secret.id })
                  }
                >
                  {secret.allowed ? "Hide again" : "Let through"}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="panel__empty">
          <p className="panel__empty-title">Nothing looks secret</p>
          <p>
            Diffreel checks every clip for keys, passwords, emails and your home folder before it
            shows or exports them. None are in this video.
          </p>
        </div>
      )}
    </section>
  );
}

interface DetailsProps {
  project: Project;
  clip: Clip;
  onEdit(body: object): Promise<Answer>;
  onClose(): void;
  /** Where Back goes. */
  back: string;
}

/** A field that sends its value when Enter is pressed or focus leaves it. */
function useField(value: string): [string, (next: string) => void] {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return [text, setText];
}

export function Details({ project, clip, onEdit, onClose, back }: DetailsProps) {
  const moment = clip.moment ? project.moments[clip.moment] : undefined;
  const [start, setStart] = useField(String(clip.start));
  const [length, setLength] = useField(String(clip.length));
  const [words, setWords] = useField(clip.text ?? "");

  const seconds = (text: string) => {
    const parts = text.trim().split(":").map(Number);
    const total = parts.length === 2 ? (parts[0] ?? 0) * 60 + (parts[1] ?? 0) : (parts[0] ?? NaN);
    return Number.isFinite(total) && parts.length <= 2 ? total : NaN;
  };

  async function commitStart() {
    const value = seconds(start);
    if (value === clip.start) return;
    const answer = await onEdit({ edit: "move", clip: clip.id, start: value });
    if (answer.error) setStart(String(clip.start));
  }
  async function commitLength() {
    const value = seconds(length);
    if (value === clip.length) return;
    const answer = await onEdit({ edit: "trim", clip: clip.id, length: value });
    if (answer.error) setLength(String(clip.length));
  }
  async function commitWords(event?: FormEvent) {
    event?.preventDefault();
    if (words === (clip.text ?? "")) return;
    await onEdit({ edit: "text", clip: clip.id, text: words });
  }
  const enter = (commit: () => void) => (event: React.KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    }
  };

  return (
    <section className="panel" aria-labelledby="panel-title">
      <header className="panel__head">
        <h2 id="panel-title">{LANE_NAMES[clip.lane] ?? clip.lane} clip</h2>
        <button type="button" className="btn btn--quiet" onClick={onClose}>
          {back}
        </button>
      </header>
      <div className="details">
        <p className="details__name">{label(project, clip)}</p>
        {moment?.command ? <pre className="details__command">{moment.command}</pre> : null}
        <div className="details__row">
          <label className="field">
            <span>Starts at</span>
            <input
              inputMode="decimal"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              onBlur={commitStart}
              onKeyDown={enter(commitStart)}
            />
          </label>
          <label className="field">
            <span>Lasts (seconds)</span>
            <input
              inputMode="decimal"
              value={length}
              onChange={(event) => setLength(event.target.value)}
              onBlur={commitLength}
              onKeyDown={enter(commitLength)}
            />
          </label>
        </div>
        <p className="details__hint">
          {time(clip.start)} to {time(clip.start + clip.length)}. Times are seconds, or
          minutes:seconds.
        </p>
        <form className="field" onSubmit={commitWords}>
          <label htmlFor="clip-words">{clip.lane === "captions" ? "Caption" : "Words shown"}</label>
          <textarea
            id="clip-words"
            rows={3}
            value={words}
            placeholder={moment?.title ?? ""}
            onChange={(event) => setWords(event.target.value)}
            onBlur={() => commitWords()}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                commitWords();
              }
            }}
          />
        </form>
        <div className="details__actions">
          <button
            type="button"
            className="btn"
            onClick={() => onEdit({ edit: "split", clip: clip.id, at: clock.get() })}
          >
            Split at the playhead
          </button>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const answer = await onEdit({ edit: "remove", clip: clip.id });
              if (!answer.error) onClose();
            }}
          >
            <PikaIcon icon={DeleteDustbin01Icon} size={16} />
            Remove clip
          </button>
        </div>
        <p className="details__hint">
          Drag the clip to move it and its end to trim it. S splits, Delete removes, Escape goes
          back.
        </p>
      </div>
    </section>
  );
}
