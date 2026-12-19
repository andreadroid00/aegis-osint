import { store } from './store.js';
import { tweenNumber } from '../lib/tween.js';

export function computeTension(stats) {
  const a = stats.aircraft || {};
  const n = stats.news || {};
  const air = Math.min(20, (a.mil || 0) * 0.8 + (a.emergency || 0) * 12);
  const news = Math.min(25, ((n.critical || 0) / 45) * 25);
  const ew = Math.min(20, ((stats.gpsjam?.high || 0) / 90) * 20);
  const thermal = Math.min(20, ((stats.firms?.high || 0) / 180) * 20);
  const seismic = Math.min(15, (stats.earthquakes?.major || 0) * 3.5);
  const score = Math.max(8, Math.min(99, Math.round(air + news + ew + thermal + seismic)));
  return { score, parts: { air, news, ew, thermal, seismic } };
}

export function initTension() {
  const el = document.getElementById('tension-score');
  const pill = document.getElementById('tension-pill');
  let last = 0;
  store.subscribe((s, patch) => {
    if (!patch.stats) return;
    const { score } = computeTension(s.stats);
    if (score === last) return;
    last = score;
    tweenNumber(el, score, { format: n => `${Math.round(n)}/100` });
    pill.classList.toggle('high', score >= 70);
  });
}
