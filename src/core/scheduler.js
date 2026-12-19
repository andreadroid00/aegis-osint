// Central polling: pauses on hidden tabs, exponential backoff on error, jitter, manual trigger.
const tasks = new Map();

export function schedule(id, fn, { interval, jitter = 0.1, maxBackoff = 8, immediate = true } = {}) {
  cancel(id);
  const t = { id, fn, interval, jitter, maxBackoff, fails: 0, timer: null, running: false, stopped: false, last: 0 };
  tasks.set(id, t);
  const loop = async () => {
    if (t.stopped) return;
    if (document.hidden) {
      t.timer = setTimeout(loop, 1000); // check again soon; resume() handles the immediate catch-up
      return;
    }
    await run(t);
    plan(t);
  };
  const plan = t2 => {
    if (t2.stopped) return;
    const base = t2.interval * Math.min(2 ** t2.fails, t2.maxBackoff);
    const wait = base * (1 + (Math.random() * 2 - 1) * t2.jitter);
    t2.timer = setTimeout(loop, wait);
  };
  if (immediate) loop();
  else plan(t);
  return t;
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

export function trigger(id) {
  const t = tasks.get(id);
  if (!t) return Promise.resolve();
  clearTimeout(t.timer);
  return run(t).then(() => {
    if (!t.stopped) t.timer = setTimeout(() => trigger(id), t.interval);
  });
}

export function cancel(id) {
  const t = tasks.get(id);
  if (t) {
    t.stopped = true;
    clearTimeout(t.timer);
    tasks.delete(id);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  for (const t of tasks.values()) if (Date.now() - t.last > t.interval) trigger(t.id);
});
