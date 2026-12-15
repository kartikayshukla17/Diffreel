// The editor on the landing page: drag the timeline or press play, and the frame follows the playhead.
// The range input is the control for the keyboard and for screen readers. A pointer drags the lanes themselves,
// because a native thumb stops short of both ends and would leave the playhead up to 8px from the finger.
// The scenes' start times and the captions come from the page, so they are written down once.
const LENGTH = 92;
const at = (list, t) => list.filter(([from]) => t >= from).at(-1)[1];
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

for (const root of document.querySelectorAll('[data-player]')) {
  const scrub = root.querySelector('.dr__scrub');
  const play = root.querySelector('button.dr__play');
  const now = root.querySelector('[data-now]');
  const caption = root.querySelector('.sc__cap');
  const scenes = [...root.querySelectorAll('[data-shot]')];
  const starts = scenes.map(el => [+el.dataset.from, el]);
  const lines = [...root.querySelectorAll('[data-at]')];
  const clips = [...root.querySelectorAll('.tl__clip')].map(el => [el, +el.style.getPropertyValue('--s'), +el.style.getPropertyValue('--e')]);
  const says = clips.filter(([el]) => el.dataset.say).map(([el, from]) => [from, el.dataset.say]);
  const head = root.querySelector('.tl__head');
  let time = +scrub.value, frame = 0, last = 0;

  function show(t) {
    time = Math.min(LENGTH, Math.max(0, t));
    const scene = at(starts, time);
    head.style.setProperty('--t', time);
    scrub.value = time;
    scrub.setAttribute('aria-valuetext', `${clock(time)} of ${clock(LENGTH)}`);
    now.textContent = clock(time);
    caption.textContent = at(says, time);
    scenes.forEach(el => el.classList.toggle('is-on', el === scene));
    lines.forEach(el => el.classList.toggle('is-off', time < +el.dataset.at));
    clips.forEach(([el, from, to]) => el.classList.toggle('is-now', time >= from && time < to));
  }
  function stop() {
    cancelAnimationFrame(frame); frame = 0;
    root.classList.remove('is-playing');
    play.setAttribute('aria-label', 'Play');
  }
  function step(ms) {
    show(time + (ms - last) / 1000); last = ms;
    if (time >= LENGTH) stop(); else frame = requestAnimationFrame(step);
  }
  play.addEventListener('click', () => {
    if (frame) return stop();
    if (time >= LENGTH) show(0);
    root.classList.add('is-playing');
    play.setAttribute('aria-label', 'Pause');
    last = performance.now();
    frame = requestAnimationFrame(step);
  });
  const lanes = scrub.parentElement;
  let drag = null;
  const seek = x => {
    const box = lanes.getBoundingClientRect();
    if (frame) stop();
    show((x - box.left) / box.width * LENGTH);
  };
  const grab = e => {
    const box = lanes.getBoundingClientRect();
    const off = box.left + time / LENGTH * box.width - drag.x;
    // caught by the playhead it stays where it was held; anywhere else it comes to the pointer
    drag.off = Math.abs(off) <= (e.pointerType === 'mouse' ? 6 : 22) ? off : 0;
    drag.on = true;
    seek(e.clientX + drag.off);
  };
  lanes.addEventListener('pointerdown', e => {
    if (drag || !e.isPrimary || e.button) return;
    drag = { id: e.pointerId, x: e.clientX, off: 0, on: false };
    lanes.setPointerCapture(e.pointerId);
    // a finger may be about to scroll the page, so it moves nothing until it goes sideways or lifts
    if (e.pointerType === 'mouse') grab(e);
  });
  lanes.addEventListener('pointermove', e => {
    if (e.pointerId !== drag?.id) return;
    if (drag.on) seek(e.clientX + drag.off);
    else if (Math.abs(e.clientX - drag.x) >= 4) grab(e);
  });
  const drop = e => {
    if (e.pointerId !== drag?.id) return;
    if (!drag.on && e.type === 'pointerup') seek(e.clientX);
    if (e.type === 'pointerup') scrub.focus({ preventScroll: true });
    drag = null;
  };
  lanes.addEventListener('pointerup', drop);
  lanes.addEventListener('pointercancel', drop);
  scrub.addEventListener('input', () => { stop(); show(+scrub.value); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && frame) stop(); });
  show(time);
}
