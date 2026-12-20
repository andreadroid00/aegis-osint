// Dock layer rail: one icon per layer with a status dot; hovering/clicking an icon opens a floating card
// for that layer next to the icon; the LAYER button opens the full list. Closed at start, closes on outside click.
import { store } from '../core/store.js';
import * as registry from '../core/layerRegistry.js';
import { glyph } from './glyphs.js';
import { isMobile, closeAllPanels } from './panels.js';

const $ = (id) => document.getElementById(id);
const HOVER_OPEN_MS = 160;
const HOVER_CLOSE_MS = 380;
let mode = null; // null | 'all' | layerId
let pinned = false;
let openT = 0;
let closeT = 0;
let anchor = null;

const STATE_LABEL = { live: 'attivo', loading: 'in aggiornamento', stale: 'dati vecchi', error: 'errore', idle: 'in attesa', off: 'spento' };

export function layerState(id, s = store.get()) {
  if (!registry.isVisible(id)) return 'off';
  return s.layerStatus[id]?.state || 'idle';
}

function place() {
  const fly = $('sidebar');
  if (isMobile()) {
    fly.style.top = fly.style.left = '';
    return;
  }
  const dock = $('dock').getBoundingClientRect();
  fly.style.left = `${Math.round(dock.right + 10)}px`;
  if (mode === 'all' || !anchor) {
    fly.style.top = `${Math.round(dock.top)}px`;
    return;
  }
  const r = anchor.getBoundingClientRect();
  const h = fly.offsetHeight || 220;
  fly.style.top = `${Math.round(Math.max(dock.top, Math.min(r.top - 10, innerHeight - h - 70)))}px`;
}

export function openLayers(next = 'all', { pin = false, from = null } = {}) {
  clearTimeout(closeT);
  const fly = $('sidebar');
  if (isMobile()) {
    next = 'all';
    closeAllPanels();
  }
  mode = next;
  pinned = pin || pinned;
  anchor = from;
  fly.classList.toggle('single', mode !== 'all');
  for (const card of fly.querySelectorAll('.layer-card')) card.hidden = mode !== 'all' && card.dataset.layer !== mode;
  fly.querySelector('.flyout-extra').hidden = mode !== 'all';
  $('flyout-title').textContent = mode === 'all' ? 'LAYER & ORBITE' : registry.get(mode)?.label || 'LAYER';
  fly.hidden = false;
  place();
  syncDock();
}

export function closeLayers() {
  clearTimeout(openT);
  clearTimeout(closeT);
  mode = null;
  pinned = false;
  anchor = null;
  $('sidebar').hidden = true;
  syncDock();
}
export const toggleLayers = () => (mode === 'all' && pinned ? closeLayers() : openLayers('all', { pin: true, from: $('dock-layers-all') }));

function syncDock() {
  $('dock-layers-all').classList.toggle('on', mode === 'all');
  $('dock-layers-all').setAttribute('aria-expanded', String(mode === 'all'));
  for (const b of document.querySelectorAll('.dock-layer')) {
    b.classList.toggle('open', b.dataset.layerIcon === mode);
    b.setAttribute('aria-expanded', String(b.dataset.layerIcon === mode));
  }
}

function paint(s) {
  let on = 0;
  let err = 0;
  for (const b of document.querySelectorAll('.dock-layer')) {
    const id = b.dataset.layerIcon;
    const st = layerState(id, s);
    b.dataset.state = st;
    const text = s.layerStatus[id]?.text || '';
    b.setAttribute('aria-label', `${registry.get(id).label}: ${STATE_LABEL[st] || st}${text && st !== 'off' ? ` — ${text}` : ''}`);
    b.title = b.getAttribute('aria-label');
    if (st !== 'off') on++;
    if (st === 'error') err++;
  }
  // one glanceable summary instead of reading 14 dots: "9/14" active, with the error count on the LAYER button too
  const health = $('dock-health');
  if (health) {
    const total = document.querySelectorAll('.dock-layer').length;
    health.textContent = err ? `${err} errori` : `${on}/${total} ok`;
    health.dataset.err = String(err);
    health.title = `${on} layer attivi su ${total}${err ? `, ${err} in errore` : ''}`;
  }
  const badge = $('dock-layers-badge');
  if (badge) {
    badge.textContent = err ? `⚠${err}` : '';
    badge.title = err ? `${err} layer in errore` : '';
  }
}

export function initLayerDock() {
  const rail = $('dock-layers');
  const layers = registry.all().filter((l) => !l.hidden && l.group !== 'mode');
  rail.innerHTML = layers
    .map(
      (l) =>
        `<button type="button" class="dock-layer" data-layer-icon="${l.id}" aria-haspopup="dialog" aria-expanded="false" aria-controls="sidebar" style="--layer-color:${/^var\(--[a-z-]+\)$/.test(l.color || '') ? l.color : 'var(--accent)'}">${glyph(l.id) || '<span aria-hidden="true">•</span>'}<i class="dot" aria-hidden="true"></i></button>`
    )
    .join(''); // static, developer-defined content only (layer ids, glyph SVG, validated colour)

  $('dock-layers-all').addEventListener('click', toggleLayers);
  $('flyout-close').addEventListener('click', closeLayers);

  rail.addEventListener('click', (e) => {
    const b = e.target.closest('.dock-layer');
    if (!b) return;
    const id = b.dataset.layerIcon;
    if (mode === id && pinned) closeLayers();
    else openLayers(id, { pin: true, from: b });
  });
  // Hover intent (mouse only): open after a short delay, close shortly after leaving icon + card, unless pinned by a click.
  rail.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || isMobile()) return;
    const b = e.target.closest('.dock-layer');
    if (!b || (pinned && mode !== null)) return;
    clearTimeout(openT);
    clearTimeout(closeT);
    openT = setTimeout(() => openLayers(b.dataset.layerIcon, { from: b }), HOVER_OPEN_MS);
  });
  const leave = (e) => {
    if (e.pointerType !== 'mouse' || pinned) return;
    clearTimeout(openT);
    const to = e.relatedTarget;
    if (to && (rail.contains(to) || $('sidebar').contains(to))) return;
    closeT = setTimeout(closeLayers, HOVER_CLOSE_MS);
  };
  rail.addEventListener('pointerout', leave);
  $('sidebar').addEventListener('pointerout', leave);
  $('sidebar').addEventListener('pointerover', () => clearTimeout(closeT));
  // Any interaction inside the card pins it (so changing a filter does not make it vanish).
  $('sidebar').addEventListener('pointerdown', () => (pinned = true));

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (mode === null) return;
      if ($('sidebar').contains(e.target) || e.target.closest('.dock-layer, #dock-layers-all')) return;
      closeLayers();
    },
    true
  );
  document.addEventListener('keydown', (e) => e.key === 'Escape' && mode !== null && closeLayers());
  addEventListener('resize', () => mode !== null && place());

  store.subscribe((s, patch) => (patch.layerStatus || patch.layerVisible) && paint(s));
  paint(store.get());
}
