// Command palette (Ctrl/⌘+K): layers, actions, live targets, Fusion Alerts and places in one box. "?" lists the shortcuts.
import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import * as registry from '../core/layerRegistry.js';
import { setGlobe, setTheme } from '../core/map.js';
import { matchScore } from '../lib/fuzzy.js';
import { aircraftTools } from '../layers/aircraft.js';
import { shipTools } from '../layers/ships.js';
import { satTools } from '../layers/satellites.js';
import { startWhatIf } from '../layers/whatif.js';
import { openFusionDossier } from '../layers/fusion.js';
import { setPerf } from './chrome.js';
import { generateRecap } from './aiPanel.js';
import { togglePanel, setOpen } from './panels.js';
import { startDraw } from '../core/aoi.js';
import { shareView } from './targetActions.js';
import { openTimeline, closeTimeline } from '../core/timeline.js';
import { exportMapPng } from '../core/exportMap.js';
import { exportAiMarkdown } from './aiPanel.js';
import { toggleLayers } from './layerDock.js';

const PLACES = [
  ['Italia / Mediterraneo', 14.5, 38.5, 6.2],
  ['Europa orientale', 31.5, 48.5, 5.5],
  ['Medio Oriente', 35.2, 31.8, 6.2],
  ['Stretto di Taiwan', 121, 24.2, 6.5],
  ['Mar Rosso', 42.5, 15, 6],
  ['Stretto di Hormuz', 56.3, 26.5, 7],
  ['Baltico', 19, 58, 5.2],
  ['Mar Cinese Meridionale', 114, 14, 4.8],
  ['Globo intero', 15, 20, 1.6]
];
const SHORTCUTS = [
  ['Ctrl/⌘ + K', 'Apri la palette comandi'],
  ['?', 'Mostra questo elenco'],
  ['/', 'Vai alla ricerca nella barra superiore'],
  ['Esc', 'Chiudi palette, scheda, strumento attivo'],
  ['↑ ↓ Invio', 'Naviga ed esegui nella palette'],
  ['Clic destro / pressione lunga', 'Menu area: briefing AI, passaggi, WHAT-IF, AOI'],
  ['Doppio clic / Invio', 'Chiude il poligono di una AOI']
];

let root;
let input;
let listEl;
let items = [];
let active = 0;
let seq = 0;
let timer = 0;
let places = [];
let help = false;

const fly = (lon, lat, zoom) => ctx.map.flyTo({ center: [lon, lat], zoom, speed: 1.4, curve: 1.5 });

function staticItems() {
  const out = [];
  for (const l of registry.all().filter((x) => !x.hidden)) {
    const on = registry.isVisible(l.id);
    out.push({ group: 'LAYER', label: `${on ? 'Disattiva' : 'Attiva'} ${l.label}`, hint: on ? 'ON' : 'OFF', run: () => registry.setLayerVisible(l.id, !on) });
  }
  for (const [name, lon, lat, z] of PLACES) out.push({ group: 'VAI A', label: `Vai a ${name}`, run: () => fly(lon, lat, z) });
  const { theme, perf, globe } = store.get();
  out.push(
    { group: 'AZIONI', label: 'Genera recap AI', run: () => (setOpen('intel-panel', true), generateRecap(true)) },
    { group: 'AZIONI', label: 'Avvia WHAT-IF al centro della mappa', run: () => startWhatIf(ctx.map.getCenter().lng, ctx.map.getCenter().lat) },
    { group: 'AZIONI', label: 'Nuova area di interesse (cerchio)', run: () => startDraw('circle', () => setOpen('aoi-panel', true)) },
    { group: 'AZIONI', label: 'Nuova area di interesse (poligono)', run: () => startDraw('polygon', () => setOpen('aoi-panel', true)) },
    { group: 'AZIONI', label: `Tema ${theme === 'dark' ? 'chiaro' : 'scuro'}`, run: () => setTheme(theme === 'dark' ? 'light' : 'dark') },
    { group: 'AZIONI', label: `Modalità prestazioni ${perf ? 'off' : 'on'}`, run: () => setPerf(!perf) },
    { group: 'AZIONI', label: `Vista ${globe ? 'piana 2D' : 'globo 3D'}`, run: () => setGlobe(!globe) },
    { group: 'AZIONI', label: 'Copia link della vista', run: () => shareView('VISTA') },
    { group: 'AZIONI', label: 'Timeline 72 ore (apri/chiudi)', run: () => (document.getElementById('timeline').hidden ? openTimeline() : closeTimeline()) },
    { group: 'AZIONI', label: 'Esporta la mappa in PNG', run: () => exportMapPng() },
    { group: 'AZIONI', label: 'Scarica il briefing AI (Markdown)', run: () => exportAiMarkdown() },
    { group: 'PANNELLI', label: 'Apri/chiudi Fusion Alerts', run: () => togglePanel('fusion-panel') },
    { group: 'PANNELLI', label: 'Apri/chiudi Intel wire e analista AI', run: () => togglePanel('intel-panel') },
    { group: 'PANNELLI', label: 'Apri/chiudi Aree di interesse', run: () => togglePanel('aoi-panel') },
    { group: 'PANNELLI', label: 'Apri/chiudi Layer', run: () => toggleLayers() },
    { group: 'PANNELLI', label: 'Apri/chiudi Log', run: () => togglePanel('terminal') },
    { group: 'AIUTO', label: 'Scorciatoie da tastiera', hint: '?', run: () => showHelp() }
  );
  return out;
}

function compute() {
  const q = input.value.trim();
  if (help) {
    items = SHORTCUTS.map(([k, d]) => ({ group: 'SCORCIATOIE', label: d, hint: k, run: () => {} }));
    return render();
  }
  const scored = [];
  for (const it of staticItems()) {
    const s = matchScore(q, `${it.group} ${it.label}`);
    if (s !== null) scored.push([s, it]);
  }
  scored.sort((a, b) => a[0] - b[0]);
  const out = scored.slice(0, q ? 9 : 12).map((x) => x[1]);
  if (q.length >= 2) {
    const up = q.toUpperCase();
    for (const t of [...aircraftTools.find(up), ...satTools.find(up), ...shipTools.find(up)].slice(0, 6)) {
      out.push({
        group: 'BERSAGLI',
        label: t.title,
        hint: t.badge,
        run: () => (ctx.map.flyTo({ center: [t.lon, t.lat], zoom: t.kind === 'sat' ? 3.5 : Math.max(ctx.map.getZoom(), 8.2), speed: 1.5 }), t.open?.())
      });
    }
    for (const a of store.get().fusion || [])
      if (matchScore(q, a.place) !== null)
        out.push({ group: 'FUSION', label: `${a.place} · ${a.score}/100`, hint: a.severity, run: () => (fly(a.lon, a.lat, 4.6), openFusionDossier(a)) });
    for (const p of places) out.push({ group: 'LUOGHI', label: p.display_name, hint: 'GEO', run: () => fly(Number(p.lon), Number(p.lat), 9) });
  }
  items = out;
  active = Math.min(active, Math.max(0, items.length - 1));
  render();
  if (q.length >= 3 && !help) {
    clearTimeout(timer);
    const mySeq = ++seq;
    // Nominatim usage policy: debounced, max 1 request/s, no autocomplete-style flooding.
    timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=4&accept-language=it&q=${encodeURIComponent(q)}`, {
          headers: { Accept: 'application/json' }
        });
        const j = await res.json();
        if (mySeq !== seq) return;
        places = (Array.isArray(j) ? j : []).filter((i) => Number.isFinite(Number(i.lat)) && Number.isFinite(Number(i.lon)));
        compute();
      } catch {
        /* geocoder unavailable: local results remain */
      }
    }, 700);
  } else {
    places = [];
  }
}

function render() {
  listEl.replaceChildren();
  let last = '';
  items.forEach((it, i) => {
    if (it.group !== last) {
      last = it.group;
      const h = document.createElement('div');
      h.className = 'pal-group';
      h.setAttribute('role', 'presentation');
      h.textContent = it.group;
      listEl.appendChild(h);
    }
    const row = document.createElement('div');
    row.className = `pal-item${i === active ? ' active' : ''}`;
    row.id = `pal-opt-${i}`;
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', String(i === active));
    const t = document.createElement('span');
    t.textContent = it.label;
    row.appendChild(t);
    if (it.hint) {
      const k = document.createElement('kbd');
      k.textContent = it.hint;
      row.appendChild(k);
    }
    row.addEventListener('click', () => run(i));
    row.addEventListener('mousemove', () => i !== active && setActive(i));
    listEl.appendChild(row);
  });
  if (!items.length) {
    const e = document.createElement('div');
    e.className = 'pal-empty';
    e.textContent = 'Nessun risultato';
    listEl.appendChild(e);
  }
  input.setAttribute('aria-activedescendant', items.length ? `pal-opt-${active}` : '');
}

function setActive(i) {
  active = i;
  listEl.querySelectorAll('.pal-item').forEach((el, idx) => {
    el.classList.toggle('active', idx === i);
    el.setAttribute('aria-selected', String(idx === i));
    if (idx === i) el.scrollIntoView({ block: 'nearest' });
  });
  input.setAttribute('aria-activedescendant', `pal-opt-${i}`);
}

function run(i) {
  const it = items[i];
  if (!it || help) return;
  close();
  it.run();
}

function showHelp() {
  help = true;
  open();
}

export function open() {
  root.hidden = false;
  input.value = '';
  input.placeholder = help ? 'Scorciatoie da tastiera' : 'Cerca layer, azioni, voli, navi, satelliti, allerte o luoghi…';
  active = 0;
  places = [];
  compute();
  input.focus();
}
export function close() {
  root.hidden = true;
  help = false;
  clearTimeout(timer);
  seq++;
}

export function initPalette() {
  root = document.createElement('div');
  root.id = 'palette';
  root.hidden = true;
  root.innerHTML =
    '<div class="pal-box glass" role="dialog" aria-modal="true" aria-label="Palette comandi"><input class="pal-input" type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" autocomplete="off" spellcheck="false" /><div class="pal-list" id="pal-list" role="listbox"></div><div class="pal-foot"><span><kbd>↑↓</kbd> naviga</span><span><kbd>Invio</kbd> esegui</span><span><kbd>Esc</kbd> chiudi</span><span><kbd>?</kbd> scorciatoie</span></div></div>';
  document.body.appendChild(root);
  input = root.querySelector('input');
  listEl = root.querySelector('.pal-list');
  root.addEventListener('mousedown', (e) => e.target === root && close());
  input.addEventListener('input', () => {
    help = false;
    active = 0;
    compute();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') (e.preventDefault(), items.length && setActive((active + 1) % items.length));
    else if (e.key === 'ArrowUp') (e.preventDefault(), items.length && setActive((active - 1 + items.length) % items.length));
    else if (e.key === 'Enter') (e.preventDefault(), run(active));
    else if (e.key === 'Escape') (e.stopPropagation(), close());
    else if (e.key === '?' && !input.value) (e.preventDefault(), showHelp());
  });
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      root.hidden ? ((help = false), open()) : close();
    } else if (!typing && root.hidden && e.key === '?') {
      e.preventDefault();
      showHelp();
    } else if (!typing && root.hidden && e.key === '/') {
      e.preventDefault();
      document.getElementById('geo-search')?.focus();
    }
  });
  const btn = document.getElementById('btn-palette');
  btn?.addEventListener('click', () => ((help = false), open()));
}
