// The editor: the player, the timeline and the panel, for one video file.
// Every change, from the agent in the terminal or by hand here, goes through
// the server and comes back over its event stream, so the screen always
// shows the file as it is.

import {
  AlertCircleIcon,
  DownloadBarDownIcon,
  EyeOffIcon,
  PauseCircleSolidIcon,
  PlayCircleSolidIcon,
  PlusIcon,
} from "@pikaicons/core-free";
import { PikaIcon } from "@pikaicons/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { END_CARD, SHAPES, type Shape } from "../core/composition.ts";
import { duration, time } from "../core/edit.ts";
import { clock } from "./clock.ts";
import { Changes, Details, Secrets } from "./panel.tsx";
import { Player, player } from "./player.tsx";
import { type Answer, send, upload, useLive } from "./state.ts";
import { Timeline } from "./timeline.tsx";

/** The time beside the play button, written into its own text so a frame costs nothing. */
function Clock({ total }: { total: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(
    () =>
      clock.listen((t) => {
        const text = ref.current?.firstChild;
        if (text) (text as Text).data = time(Math.min(t, total));
      }),
    [total],
  );
  return (
    <span className="controls__time">
      <span ref={ref}>{time(0)}</span> / {time(total)}
    </span>
  );
}

/** Keys that type into a field belong to the field. */
function typing(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  return Boolean(element?.closest("input, textarea, select, [contenteditable]"));
}

export function Editor() {
  const live = useLive();
  const { state, connection, version } = live;
  const project = state?.project;
  const [selected, setSelected] = useState<string>();
  const [playing, setPlaying] = useState(false);
  /** The last sentence from a change made here: what changed, or why it couldn't. */
  const [said, setSaid] = useState<Answer>();
  const [panelOpen, setPanelOpen] = useState(false);
  const [showSecrets, setShowSecrets] = useState(false);
  /** Export was held for the secrets list, so say what to do once it has been seen. */
  const held = useRef(false);
  /** A file is being dragged over the editor. */
  const [dropping, setDropping] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  /** The shape the player shows and Export makes. */
  const [shape, setShape] = useState<Shape>("16:9");

  const length = project ? duration(project) : 0;
  const total = length + (project?.endCard === false ? 0 : END_CARD);
  const clip = project?.clips.find((each) => each.id === selected);

  // A clip the agent removed is no longer selected.
  useEffect(() => {
    if (selected && project && !project.clips.some((each) => each.id === selected))
      setSelected(undefined);
  }, [project, selected]);

  const edit = useCallback(async (body: object) => {
    const answer = await send("edit", body);
    setSaid(answer);
    return answer;
  }, []);
  const stepHistory = useCallback(async (which: "undo" | "redo") => {
    setSaid(await send(which));
  }, []);
  /** Add footage at the playhead: dropped on the page or picked with the button. */
  const addFootage = useCallback(async (files: FileList | null) => {
    const file = [...(files ?? [])].find((each) => each.type.startsWith("video/")) ?? files?.[0];
    if (!file) return;
    setSaid({ note: `Adding ${file.name}…` });
    setSaid(await upload(file, clock.get()));
  }, []);
  const seen = useCallback(async () => {
    const answer = await send("seen");
    if (answer.error) return setSaid(answer);
    if (held.current) {
      held.current = false;
      setSaid({ note: "You've seen what's hidden. Press Export again to make the file." });
    }
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (typing(event.target) || event.altKey) return;
      const command = event.metaKey || event.ctrlKey;
      if (command && event.key.toLowerCase() === "z") {
        event.preventDefault();
        stepHistory(event.shiftKey ? "redo" : "undo");
        return;
      }
      if (command) return;
      const onButton = (event.target as HTMLElement | null)?.closest("button");
      if (event.key === " " && !onButton) {
        event.preventDefault();
        player.toggle();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const by = (event.shiftKey ? 5 : 1) * (event.key === "ArrowLeft" ? -1 : 1);
        player.seek(Math.min(total, Math.max(0, clock.get() + by)));
      } else if (event.key === "Home") {
        player.seek(0);
      } else if (event.key === "Escape" && selected) {
        setSelected(undefined);
      } else if ((event.key === "Delete" || event.key === "Backspace") && selected) {
        event.preventDefault();
        edit({ edit: "remove", clip: selected }).then((answer) => {
          if (!answer.error) setSelected(undefined);
        });
      } else if (event.key.toLowerCase() === "s" && selected) {
        edit({ edit: "split", clip: selected, at: clock.get() });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [edit, selected, stepHistory, total]);

  if (connection === "closed" && !project) {
    return (
      <main className="editor editor--message">
        <h1>The editor stopped</h1>
        <p>Run diffreel open again from your terminal to see the video.</p>
      </main>
    );
  }
  if (!project) {
    return (
      <main className="editor editor--message" aria-busy="true">
        <p>{state?.error ? `The video can't be opened. ${state.error}` : "Opening the video…"}</p>
      </main>
    );
  }

  const { width, height } = SHAPES[shape];
  const exporting = state?.exporting;
  const secrets = state?.secrets ?? [];
  const panelState = state ?? { changes: [], canRedo: false, secrets: [], unseen: 0 };

  return (
    <main
      className="editor"
      data-panel-open={panelOpen || undefined}
      data-dropping={dropping || undefined}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        setDropping(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        setDropping(false);
        addFootage(event.dataTransfer.files);
      }}
    >
      <header className="topbar">
        <h1 className="topbar__name">{project.name}</h1>
        <span className="topbar__length">{time(length)}</span>
        <span className="topbar__saved" role="status">
          {connection === "closed" ? "Not connected" : "Saved"}
        </span>
        <span className="topbar__space" />
        <button
          type="button"
          className="btn topbar__panel"
          aria-expanded={panelOpen}
          onClick={() => setPanelOpen((open) => !open)}
        >
          {clip ? "Clip" : showSecrets ? "Secrets" : "Changes"}
        </button>
        {secrets.length ? (
          <button
            type="button"
            className="btn"
            aria-pressed={showSecrets && !clip}
            onClick={() => {
              setSelected(undefined);
              setShowSecrets(true);
              setPanelOpen(true);
            }}
          >
            <PikaIcon icon={EyeOffIcon} size={16} />
            Secrets <span className="count">{secrets.length}</span>
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn--action"
          disabled={Boolean(exporting)}
          onClick={async () => {
            const answer = await send("export", { shape });
            if (!answer.error) return setSaid(undefined);
            setSaid(answer);
            if (state?.unseen) {
              held.current = true;
              setSelected(undefined);
              setShowSecrets(true);
              setPanelOpen(true);
            }
          }}
        >
          <PikaIcon icon={DownloadBarDownIcon} size={16} />
          {exporting ? `Exporting… ${Math.floor(exporting.percent)}%` : "Export"}
        </button>
      </header>

      {state?.error || state?.exportError || said?.error || state?.exported ? (
        <div
          className="notice"
          role={state?.error || said?.error || state?.exportError ? "alert" : "status"}
        >
          {state?.error || said?.error || state?.exportError ? (
            <PikaIcon icon={AlertCircleIcon} size={16} />
          ) : null}
          <p>
            {state?.error
              ? `The video file can't be read: ${state.error} Showing the last good version until it is fixed.`
              : (said?.error ??
                state?.exportError ??
                `Exported ${state?.exported?.path}. It is next to the video file.`)}
          </p>
        </div>
      ) : null}

      <div className="stage">
        <div className="player">
          <Player
            version={version}
            shape={shape}
            width={width}
            height={height}
            total={total}
            onPlaying={setPlaying}
          />
        </div>
        <div className="controls">
          <button
            type="button"
            className="controls__play"
            aria-label={playing ? "Pause" : "Play"}
            onClick={() => player.toggle()}
          >
            <PikaIcon icon={playing ? PauseCircleSolidIcon : PlayCircleSolidIcon} size={28} />
          </button>
          <Clock total={total} />
          <fieldset className="sizes">
            <legend className="visually-hidden">Size</legend>
            {(Object.keys(SHAPES) as Shape[]).map((each) => (
              <label key={each}>
                <input
                  type="radio"
                  name="size"
                  value={each}
                  checked={shape === each}
                  onChange={() => setShape(each)}
                />
                {each}
              </label>
            ))}
          </fieldset>
          <button type="button" className="btn btn--quiet" onClick={() => picker.current?.click()}>
            <PikaIcon icon={PlusIcon} size={16} />
            <span className="controls__words">Add footage</span>
          </button>
          <input
            ref={picker}
            type="file"
            accept="video/*"
            hidden
            onChange={(event) => {
              addFootage(event.target.files);
              event.target.value = "";
            }}
          />
          <p className="controls__said" aria-live="polite">
            {said && !said.error ? said.note : ""}
          </p>
        </div>
      </div>

      <aside className="side">
        {clip ? (
          <Details
            project={project}
            clip={clip}
            onEdit={edit}
            onClose={() => setSelected(undefined)}
            back={showSecrets ? "Back to secrets" : "Back to changes"}
          />
        ) : showSecrets ? (
          <Secrets
            state={panelState}
            onEdit={edit}
            onSeen={seen}
            onShowClip={(id) => {
              const target = project.clips.find((each) => each.id === id);
              if (target) player.seek(target.start);
              setSelected(id);
            }}
            onClose={() => setShowSecrets(false)}
          />
        ) : (
          <Changes state={panelState} onStep={stepHistory} />
        )}
      </aside>

      <Timeline
        project={project}
        total={total}
        selected={selected}
        onSelect={setSelected}
        onEdit={edit}
      />
    </main>
  );
}
