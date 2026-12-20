import { store } from '../core/store.js';

export function initSpaceBadge() {
  const el = document.getElementById('space-badge');
  store.subscribe((s, patch) => {
    if (!patch.stats) return;
    const w = s.stats.spaceweather;
    if (!w || w.kp == null) return;
    el.hidden = false;
    const calm = w.g >= 3 ? 'tempesta forte' : w.g >= 1 ? 'tempesta' : 'calmo';
    el.textContent = `Spazio: ${calm} · Kp ${Number(w.kp).toFixed(1)}${w.flare ? ` · ${w.flare}` : ''}`;
    el.className = `space-badge ${w.g >= 3 ? 'g3' : w.g >= 1 ? 'g1' : ''}`;
    el.title = `Meteo spaziale NOAA SWPC — ${w.impact}`;
  });
}
