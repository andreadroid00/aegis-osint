// Number counter that glides to its target (used for the tension score). Respects reduced motion / perf mode.
export function tweenNumber(el, to, { format = (n) => String(Math.round(n)), duration = 650, instant = false } = {}) {
  cancelAnimationFrame(el.__tween);
  const from = Number(el.dataset.v ?? to);
  el.dataset.v = String(to);
  const reduce = instant || matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('perf');
  if (reduce || from === to) {
    el.textContent = format(to);
    return;
  }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / duration);
    const e = 1 - Math.pow(1 - k, 3);
    el.textContent = format(from + (to - from) * e);
    if (k < 1) el.__tween = requestAnimationFrame(step);
  };
  el.__tween = requestAnimationFrame(step);
}
