import { store } from '../core/store.js';
import * as registry from '../core/layerRegistry.js';
import { html, raw } from '../lib/escape.js';
import { glyph } from './glyphs.js';
import { hhmm } from '../lib/format.js';

const GROUP_ORDER = ['intel', 'space', 'tracking', 'infra', 'hazards', 'environment'];

function cardHtml(l) {
  const filters = (l.filters || []).map((f) =>
    f.type === 'select'
      ? html`<select class="tac-select" data-filter="${l.id}:${f.key}">${f.options.map(([v, t]) => html`<option value="${v}">${t}</option>`)}</select>`
      : html`<input type="text" class="tac-input" data-filter="${l.id}:${f.key}" placeholder="${f.placeholder}" />`
  );
  return html`
    <div class="layer-card" data-layer="${l.id}" style="--layer-color:${l.color || 'var(--accent)'};">
      <div class="layer-row">
        <div class="layer-meta">
          <span class="layer-title"><span class="gly">${glyph(l.id) ? raw(glyph(l.id)) : l.icon}</span>${l.label}</span>
          <span class="layer-sub"><span class="status-dot" data-dot></span><span data-status>…</span></span>
        </div>
        <div class="card-actions">
          ${(l.actions || []).map((a) => html`<button type="button" class="btn-tac btn-green btn-sm" data-card-action="${l.id}:${a.id}">${a.label}</button>`)}
          ${filters.length ? html`<button type="button" class="btn-tac btn-sm filters-toggle" data-filters-toggle aria-expanded="false">Filtri</button>` : ''}
          <label class="switch"><input type="checkbox" data-toggle="${l.id}" ${registry.isVisible(l.id) ? 'checked' : ''}><span class="slider"></span></label>
        </div>
      </div>
      ${filters.length ? html`<div class="air-filters">${filters}</div>` : ''}
      ${l.legend ? html`<div class="legend-row">${l.legend.map(([c, t]) => html`<span><i style="background:${c};"></i>${t}</span>`)}</div>` : ''}
      ${l.id === 'satellites' ? html`<div class="pass-list" data-passes><span class="pass-empty">PREVISIONE PASSAGGI: in calcolo…</span></div>` : ''}
    </div>`;
}

function passesHtml(passes) {
  if (!passes) return html`<span class="pass-empty">PREVISIONE PASSAGGI: in calcolo…</span>`;
  const now = Date.now();
  const list = passes.list.filter((p) => p.end.getTime() > now).slice(0, 4);
  const head = html`<span>PROSSIMI PASSAGGI SU ${passes.point.lat.toFixed(1)}°, ${passes.point.lon.toFixed(1)}° (CENTRO MAPPA · 24H · SGP4)</span>`;
  if (!list.length) return html`${head}<span class="pass-empty">Nessun passaggio nelle prossime 24 h</span>`;
  return html`${head}${list.map((p) => html`<div class="pass-row"><span class="pass-name" style="color:${p.color};">${p.name}</span><span>${hhmm(p.start)}–${hhmm(p.end)} · EL ${Math.round(p.maxElevationDeg)}°</span></div>`)}`;
}

export function initLayerPanel(root, { onFilter }) {
  const layers = registry.all().filter((l) => !l.hidden && l.group !== 'mode');
  const sorted = [...layers].sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  root.innerHTML = String(html`${sorted.map(cardHtml)}`);

  root.addEventListener('change', (e) => {
    const t = e.target.closest('[data-toggle]');
    if (t) registry.setLayerVisible(t.dataset.toggle, t.checked);
    const f = e.target.closest('select[data-filter]');
    if (f) onFilter(...f.dataset.filter.split(':'), f.value);
  });
  root.addEventListener('input', (e) => {
    const f = e.target.closest('input[data-filter]');
    if (f) onFilter(...f.dataset.filter.split(':'), f.value);
  });
  root.addEventListener('click', (e) => {
    const ft = e.target.closest('[data-filters-toggle]');
    if (ft) {
      const open = ft.closest('.layer-card').classList.toggle('expanded');
      ft.setAttribute('aria-expanded', String(open));
      return;
    }
    const b = e.target.closest('[data-card-action]');
    if (!b) return;
    const [lid, aid] = b.dataset.cardAction.split(':');
    registry
      .get(lid)
      ?.actions?.find((a) => a.id === aid)
      ?.run();
  });

  let lastPasses = null;
  const paint = (s, patch = null) => {
    // only the keys this panel shows; text/class are written only when they differ
    if (patch && !patch.layerStatus && !patch.layerVisible && !patch.passes) return;
    for (const l of sorted) {
      const card = root.querySelector(`[data-layer="${l.id}"]`);
      const st = s.layerStatus[l.id];
      if (!card || !st) continue;
      const txt = card.querySelector('[data-status]');
      if (txt.textContent !== st.text) txt.textContent = st.text;
      const dot = card.querySelector('[data-dot]');
      if (dot.className !== `status-dot ${st.state}`) dot.className = `status-dot ${st.state}`;
      const cb = card.querySelector('[data-toggle]');
      if (cb.checked !== registry.isVisible(l.id)) cb.checked = registry.isVisible(l.id);
    }
    const pl = root.querySelector('[data-passes]');
    if (pl && s.passes && s.passes !== lastPasses) {
      lastPasses = s.passes;
      pl.innerHTML = String(passesHtml(s.passes));
    }
  };
  store.subscribe(paint);
  paint(store.get());
}
