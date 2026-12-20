import { store } from './store.js';
import { tweenNumber } from '../lib/tween.js';
import { computeTension, pushHistory } from '../lib/tension.js';
import { debounce } from './scheduler.js';
import { sparkline } from '../lib/spark.js';
import { html, raw } from '../lib/escape.js';

export { computeTension };
const KEY = 'aegis_tension_hist';
let history = [];

const load = () => {
  try {
    history = JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    history = [];
  }
};
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(history));
  } catch {
    /* quota / private mode */
  }
};

export const tensionHistory = () => history;

export const band = (score) => (score >= 70 ? { id: 'high', label: 'critico' } : score >= 35 ? { id: 'mid', label: 'elevato' } : { id: 'low', label: 'calmo' });

function cardHtml(t) {
  const spark = sparkline(
    history.map((h) => h.score),
    { color: 'var(--warn)', height: 40 }
  );
  const span = history.length > 1 ? Math.round((history[history.length - 1].t - history[0].t) / 3600_000) : 0;
  return html`
    <div class="tension-card-hdr"><b>TENSIONE ${t.score}/100 · ${band(t.score).label}</b><span>INDICE EURISTICO · PUNTI SOPRA IL LIVELLO NORMALE · calmo &lt; 35 · elevato 35–69 · critico ≥ 70</span></div>
    ${t.parts.map(
      (
        p
      ) => html`<div class="tension-row"><span>${p.label}</span><i style="--w:${Math.round((p.points / p.cap) * 100)}%"></i><b>${p.raw === null ? 'N/D' : `+${p.points.toFixed(1)}`}<small>/${p.cap}</small></b></div>
      <div class="tension-src">${p.raw === null ? 'dato non ancora disponibile' : `${p.shown} ${p.unit}`} · normale ≤ ${p.normal} · peso ${p.cap}</div>`
    )}
    <div class="tension-hist"><span>ULTIME ${span || 0}H (max 72H, accumulate su questo dispositivo)</span>${spark ? raw(spark) : html`<em>storico in accumulo…</em>`}</div>
    <p class="tension-note">Indice euristico, non una previsione: somma di contributi: ogni fonte aggiunge punti solo sopra il suo livello normale, fino al suo peso. Calcolata solo su dati globali. I voli sono esclusi perché il feed ADS-B copre solo l'area visibile.${t.complete ? '' : ` Fonti mancanti: ${t.parts.filter((p) => p.raw === null).length}.`}</p>`;
}

export function initTension() {
  const el = document.getElementById('tension-score');
  const pill = document.getElementById('tension-pill');
  const card = document.getElementById('tension-card');
  load();
  let last = -1;
  let current = computeTension({});
  const show = () => {
    card.innerHTML = String(cardHtml(current));
    card.hidden = false;
    pill.setAttribute('aria-expanded', 'true');
  };
  const hide = () => {
    card.hidden = true;
    pill.setAttribute('aria-expanded', 'false');
  };
  pill.addEventListener('mouseenter', show);
  pill.addEventListener('mouseleave', hide);
  pill.addEventListener('focus', show);
  pill.addEventListener('blur', hide);
  pill.addEventListener('click', () => (card.hidden ? show() : hide()));

  // Recompute only when statistics changed, debounced (several layers often report in the same second).
  const recompute = debounce(
    () => {
      const s = store.get();
      current = computeTension(s.stats);
      if (!current.known) return;
      if (!card.hidden) card.innerHTML = String(cardHtml(current));
      if (current.score === last) return;
      last = current.score;
      history = pushHistory(history, { t: Date.now(), score: current.score });
      save();
      tweenNumber(el, current.score, { format: (n) => `${Math.round(n)}/100` });
      const b = band(current.score);
      pill.dataset.band = b.id;
      pill.classList.toggle('high', b.id === 'high');
      pill.title = `Tensione ${current.score}/100: ${b.label}. Tocca o passa il mouse per la scomposizione`;
    },
    250,
    { deferWhileMoving: true }
  );
  store.subscribe((_s, patch) => patch.stats && recompute());
}
