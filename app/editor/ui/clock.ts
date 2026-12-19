// The playhead's time, outside React. It changes on every frame while the
// video plays, so the few things that follow it (the playhead, the time and
// which clip is playing) listen here and change only what they must.

type Listener = (seconds: number) => void;

let now = 0;
const listeners = new Set<Listener>();

export const clock = {
  get(): number {
    return now;
  },
  set(seconds: number) {
    if (seconds === now) return;
    now = seconds;
    for (const listener of listeners) listener(seconds);
  },
  listen(listener: Listener): () => void {
    listeners.add(listener);
    listener(now);
    return () => listeners.delete(listener);
  },
};
