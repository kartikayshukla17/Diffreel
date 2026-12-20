// The timeline: three lanes, video, voice and captions, as on the site. Chat,
// code, terminal and browser clips never play at once, so they share the
// video lane. Drag a clip to move it, drag its end to trim it, and drag the
// ruler to move the playhead. Everything dragged follows the pointer exactly.

import { type PointerEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { label, time } from "../core/edit.ts";
import type { Clip, LaneId, Project } from "../core/types.ts";
import { clock } from "./clock.ts";
import { player } from "./player.tsx";
import type { Answer } from "./state.ts";

const ROWS: { name: string; lanes: LaneId[]; className: string }[] = [
  {
    name: "Video",
    lanes: ["chat", "code", "terminal", "browser", "footage"],
    className: "tl__lane--video",
  },
  { name: "Voice", lanes: ["voice"], className: "tl__lane--voice" },
  { name: "Captions", lanes: ["captions"], className: "tl__lane--captions" },
];

/** Ruler steps, in seconds: the smallest that leaves room for its label. */
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300];
const LABEL_ROOM = 64;
/** Below this many pixels a pointer press is a click, not a drag. */
const DRAG = 3;

const tenth = (seconds: number) => Math.round(seconds * 10) / 10;

interface Props {
  project: Project;
  /** Seconds the timeline spans: the video and its end card. */
  total: number;
  selected?: string;
  onSelect(id: string | undefined): void;
  onEdit(body: object): Promise<Answer>;
}

/** The clips playing now, changing only when that set changes. */
function usePlaying(clips: Clip[]): Set<string> {
  const [ids, setIds] = useState("");
  useEffect(
    () =>
      clock.listen((t) => {
        const now = clips
          .filter((clip) => t >= clip.start && t < clip.start + clip.length)
          .map((clip) => clip.id)
          .join(" ");
        setIds((was) => (was === now ? was : now));
      }),
    [clips],
  );
  return new Set(ids.split(" ").filter(Boolean));
}

export function Timeline({ project, total, selected, onSelect, onEdit }: Props) {
  const area = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  /** A drag let go and sent, shown where it was dropped until the server answers. */
  const [pending, setPending] = useState<{ id: string; start?: number; length?: number }>();
  const playing = usePlaying(project.clips);
  const pps = width > 0 && total > 0 ? width / total : 0;

  useLayoutEffect(() => {
    const element = area.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The playhead follows the clock directly: no React work on every frame.
  useEffect(
    () =>
      clock.listen((t) => {
        const element = head.current;
        if (!element) return;
        element.style.transform = `translateX(${t * pps}px)`;
        element.setAttribute("aria-valuenow", String(tenth(t)));
        element.setAttribute("aria-valuetext", time(t));
      }),
    [pps],
  );

  // A new video from the server replaces whatever was being shown in its place.
  // biome-ignore lint/correctness/useExhaustiveDependencies: clear when the video changes
  useEffect(() => setPending(undefined), [project]);

  function scrub(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !area.current || !pps) return;
    const box = area.current.getBoundingClientRect();
    const at = (x: number) => Math.min(total, Math.max(0, (x - box.left) / pps));
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    player.scrubbing = true;
    player.seek(at(event.clientX));
    const move = (next: globalThis.PointerEvent) => player.seek(at(next.clientX));
    const up = () => {
      player.scrubbing = false;
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  }

  function drag(event: PointerEvent<HTMLElement>, clip: Clip, mode: "move" | "trim") {
    if (event.button !== 0 || !pps) return;
    event.stopPropagation();
    const element = (event.currentTarget.closest(".tl__clip") as HTMLElement | null) ?? undefined;
    if (!element) return;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    const from = event.clientX;
    let dx = 0;
    const move = (next: globalThis.PointerEvent) => {
      dx = next.clientX - from;
      if (mode === "move") {
        const shift = Math.max(-clip.start * pps, dx);
        element.style.transform = `translateX(${shift}px)`;
      } else {
        element.style.width = `${Math.max(0.5 * pps, clip.length * pps + dx) - 2}px`;
      }
      element.dataset.dragging = "";
    };
    const up = async () => {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      element.style.transform = "";
      element.style.width = "";
      delete element.dataset.dragging;
      if (Math.abs(dx) < DRAG) {
        if (mode === "move") onSelect(clip.id);
        return;
      }
      if (mode === "move") {
        const start = Math.max(0, tenth(clip.start + dx / pps));
        setPending({ id: clip.id, start });
        const answer = await onEdit({ edit: "move", clip: clip.id, start });
        if (answer.error) setPending(undefined);
      } else {
        const length = Math.max(0.5, tenth(clip.length + dx / pps));
        setPending({ id: clip.id, length });
        const answer = await onEdit({ edit: "trim", clip: clip.id, length });
        if (answer.error) setPending(undefined);
      }
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  }

  const step = STEPS.find((each) => each * pps >= LABEL_ROOM) ?? STEPS.at(-1) ?? 60;
  const marks = pps ? Array.from({ length: Math.floor(total / step) + 1 }, (_, i) => i * step) : [];

  return (
    <section className="tl" aria-label="Timeline">
      <div className="tl__names" aria-hidden="true">
        <span className="tl__ruler-gap" />
        {ROWS.map((row) => (
          <span key={row.name} className={`tl__name ${row.className}`}>
            {row.name}
          </span>
        ))}
      </div>
      <div className="tl__area" ref={area}>
        <div className="tl__ruler" onPointerDown={scrub}>
          {marks.map((seconds) => (
            <span key={seconds} style={{ transform: `translateX(${seconds * pps}px)` }}>
              {time(seconds).replace(/\.0$/, "")}
            </span>
          ))}
        </div>
        {ROWS.map((row) => (
          <ul
            key={row.name}
            className={`tl__lane ${row.className}`}
            aria-label={`${row.name} lane`}
            onPointerDown={scrub}
          >
            {project.clips
              .filter((clip) => row.lanes.includes(clip.lane))
              .map((clip) => {
                const shown = pending?.id === clip.id ? { ...clip, ...pending } : clip;
                const name = label(project, clip);
                return (
                  <li
                    key={clip.id}
                    className="tl__clip"
                    data-now={playing.has(clip.id) || undefined}
                    data-selected={selected === clip.id || undefined}
                    style={{
                      left: `${shown.start * pps}px`,
                      width: `${Math.max(shown.length * pps - 2, 2)}px`,
                    }}
                  >
                    <button
                      type="button"
                      className="tl__face"
                      aria-label={`${name}, ${time(clip.start)} to ${time(clip.start + clip.length)}`}
                      aria-pressed={selected === clip.id}
                      onPointerDown={(event) => drag(event, clip, "move")}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          event.stopPropagation();
                          onSelect(clip.id);
                        }
                      }}
                    >
                      <b>{name}</b>
                    </button>
                    <span
                      className="tl__trim"
                      aria-hidden="true"
                      onPointerDown={(event) => drag(event, clip, "trim")}
                    />
                  </li>
                );
              })}
          </ul>
        ))}
        <div
          ref={head}
          className="tl__head"
          role="slider"
          tabIndex={0}
          aria-label="Playhead"
          aria-valuemin={0}
          aria-valuemax={tenth(total)}
          aria-valuenow={tenth(clock.get())}
          onPointerDown={scrub}
        />
      </div>
    </section>
  );
}
