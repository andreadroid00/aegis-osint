import { store } from '../core/store.js';
import { ctx } from '../core/ctx.js';
import { html } from '../lib/escape.js';
import { openFusionDossier } from '../layers/fusion.js';
import { isMobile, setOpen } from './panels.js';

export function initFusionPanel() {
  const list = document.getElementById('fusion-list');
  const count = document.getElementById('fusion-count');
  const badge = document.getElementById('dock-fusion');
  const chip = document.getElementById('fusion-chip');
  let alerts = [];

  const render = () => {
    count.textContent = alerts.length ? `(${alerts.length})` : '';
    badge.textContent = alerts.length || '';
    badge.classList.toggle('on', alerts.length > 0);
    // the strongest open alert, named, in the top bar: the one actionable item on the screen
    const top = alerts[0];
    chip.hidden = !top;
    if (top) {
      chip.dataset.sev = top.severity;
      chip.title = `Allerta Fusion più grave: ${top.place}, punteggio ${top.score}. Tocca per aprirla.`;
      const b = document.createElement('b');
      b.textContent = String(top.score);
      const t = document.createElement('span');
      t.textContent = top.place;
      chip.replaceChildren(b, t);
    }
    list.innerHTML = alerts.length
      ? String(
          html`${alerts.map(
            (a, i) => html`<div class="fusion-item" data-sev="${a.severity}">
            <button type="button" data-i="${i}" aria-label="Apri allerta ${a.place}"><span class="fusion-score">${a.score}</span><span style="min-width:0"><div class="fusion-name">${a.place}</div><div class="fusion-sub">${a.severity} · ${a.groups} FONTI · ${a.signals.length} SEGNALI</div></span><span aria-hidden="true">›</span></button>
            <details class="fusion-why"><summary>PERCHÉ</summary>${a.explain.map((l) => html`<div class="why-line">• ${l}</div>`)}</details>
          </div>`
          )}`
        )
      : String(
          html`<div class="fusion-empty">NESSUNA CONVERGENZA DI SEGNALI INDIPENDENTI AL MOMENTO.<br>Le allerte compaiono quando ≥2 fonti diverse coincidono nella stessa area.</div>`
        );
  };
  chip.addEventListener('click', () => {
    const a = alerts[0];
    if (!a) return;
    ctx.map.flyTo({ center: [a.lon, a.lat], zoom: Math.max(ctx.map.getZoom(), 4.6), speed: 1.2, curve: 1.5 });
    openFusionDossier(a);
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-i]');
    if (!b) return;
    const a = alerts[Number(b.dataset.i)];
    if (!a) return;
    ctx.map.flyTo({ center: [a.lon, a.lat], zoom: Math.max(ctx.map.getZoom(), 4.6), speed: 1.2, curve: 1.5 });
    openFusionDossier(a);
    if (isMobile()) setOpen('fusion-panel', false);
  });
  store.subscribe((s, patch) => {
    if (!patch.fusion) return;
    alerts = s.fusion || [];
    render();
  });
  render();
}
