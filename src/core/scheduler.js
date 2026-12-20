// Central timer hub: every periodic job (network polling AND local UI ticks) goes through here.
// Hidden tab = full pause (no timers armed, no requests, no renders); on return, overdue jobs run once.
// Polling jobs get exponential backoff on error and jitter; `trigger()` runs a job now.
const tasks = new Map();
const hidden = () => document.hidden;
let moving = false; // map pan/zoom/rotation in progress (set by core/map.js)

/**
 * @param id        unique id (re-scheduling an id replaces it)
 * @param fn        sync or async job; a throw counts as a failure (backoff)
 * @param o.interval ms between runs
 * @param o.jitter  ± fraction of the interval (polling only; 0 for UI ticks)
 * @param o.maxBackoff cap of the 2^fails multiplier
 * @param o.immediate run once right away
 * @param o.dynamic optional () => ms, re-read before each wait (e.g. zoom-dependent tick)
 * @param o.deferWhileMoving non-essential job: a run that falls during a map gesture waits for moveend
 */
export function schedule(id, fn, { interval, jitter = 0.1, maxBackoff = 8, immediate = true, dynamic = null, deferWhileMoving = false } = {}) {
  cancel(id);
  const t = { id, fn, interval, jitter, maxBackoff, dynamic, deferWhileMoving, deferred: false, fails: 0, timer: null, running: false, stopped: false, paused: false, last: 0 };
  tasks.set(id, t);
  if (immediate) loop(t);
  else plan(t);
  return t;
}

/** Local UI tick (no backoff, no jitter, no immediate run). */
export const every = (id, fn, interval, o = {}) => schedule(id, fn, { interval, jitter: 0, maxBackoff: 1, immediate: false, ...o });

async function loop(t) {
  if (t.stopped) return;
  if (hidden()) {
    t.paused = true; // nothing armed while hidden: visibilitychange resumes us
    return;
  }
  if (moving && t.deferWhileMoving) {
    t.deferred = true; // resumed by setMapMoving(false)
    return;
  }
  await run(t);
  plan(t);
}

function plan(t) {
  if (t.stopped) return;
  clearTimeout(t.timer);
  const base = (t.dynamic ? t.dynamic() : t.interval) * Math.min(2 ** t.fails, t.maxBackoff);
  const wait = base * (1 + (Math.random() * 2 - 1) * t.jitter);
  t.timer = setTimeout(() => loop(t), wait);
}

async function run(t) {
  if (t.running) return;
  t.running = true;
  try {
    await t.fn();
    t.fails = 0;
  } catch {
    t.fails++;
  } finally {
    t.running = false;
    t.last = Date.now();
  }
}

/** Run a job now (manual refresh, moveend…), then continue on its normal cadence. */
export function trigger(id) {
  const t = tasks.get(id);
  if (!t) return Promise.resolve();
  clearTimeout(t.timer);
  return run(t).then(() => plan(t));
}

export function cancel(id) {
  const t = tasks.get(id);
  if (t) {
    t.stopped = true;
    clearTimeout(t.timer);
    tasks.delete(id);
  }
}

/** Called by the map on movestart/moveend: deferred non-essential jobs run once the gesture ends. */
export function setMapMoving(on) {
  moving = on;
  if (on) return;
  for (const t of tasks.values()) {
    if (!t.deferred) continue;
    t.deferred = false;
    loop(t);
  }
}
export const isMapMoving = () => moving;

/** Debounce helper for recomputations driven by data changes (default 250 ms). */
export function debounce(fn, ms = 250, { deferWhileMoving = false } = {}) {
  let timer = null;
  const fire = (args) => {
    if (deferWhileMoving && moving) {
      timer = setTimeout(() => fire(args), ms); // try again after the gesture
      return;
    }
    fn(...args);
  };
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fire(args), ms);
  };
}

/** Test/diagnostic view: armed timers right now. */
export const armedTasks = () => [...tasks.values()].filter((t) => !t.paused && t.timer).map((t) => t.id);

document.addEventListener('visibilitychange', () => {
  if (hidden()) {
    for (const t of tasks.values()) {
      clearTimeout(t.timer);
      t.timer = null;
      t.paused = true;
    }
    return;
  }
  for (const t of tasks.values()) {
    if (!t.paused) continue;
    t.paused = false;
    // overdue → run now; otherwise wait out the rest of the interval
    if (Date.now() - t.last >= t.interval) loop(t);
    else plan(t);
  }
});
