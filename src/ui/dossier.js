// Dossier: rich side card for the selected target. Structured data in, escaped HTML out.
// Actions are delegated (no inline handlers). `ctl.popup` keeps the old popup surface (getLngLat/setLngLat) so layers need no change.
import { maplibregl } from '../core/map.js';
import { ctx } from '../core/ctx.js';
import { html, raw, safeUrl } from '../lib/escape.js';
import { sparkline } from '../lib/spark.js';
import { isMobile } from './panels.js';

const safeColor = (c) => (/^#[0-9a-f]{3,8}$/i.test(c || '') || /^var\(--[a-z-]+\)$/.test(c || '') ? c : '');
let active = null;
let marker = null;

const $ = (id) => document.getElementById(id);

export function closeDossier() {
  if (!active) return;
  const a = active;
  active = null;
  $('dossier-card').classList.remove('open');
  marker?.remove();
  marker = null;
  a.onClose?.();
}

export const activeDossier = () => active;

function renderBody(d, expanded) {
  const row = ([k, v, color]) =>
    html`<div class="dossier-row"><span class="dossier-k">${k}</span><span class="dossier-v" style="${color ? `color:${safeColor(color)}` : ''}">${v}</span></div>`;
  const links = (d.links || []).map((l) => ({ href: safeUrl(l.href), label: l.label })).filter((l) => l.href);
  const spark = (d.spark || []).map((s) => {
    const svg = sparkline(s.values, { color: s.color });
    return svg ? html`<div class="dossier-spark"><div class="spark-lbl"><span>${s.label}</span><b>${s.now}</b></div>${raw(svg)}</div>` : '';
  });
  return html`
    <div class="dossier-hdr">${d.badge ? html`<span class="dossier-badge">${d.badge}</span>` : ''}<span>${d.title}</span></div>
    ${(d.rows || []).map(row)}
    ${spark}
    ${
      expanded && d.extra
        ? html`<div class="dossier-extra">${d.extra.map(row)}${d.alert ? html`<div class="dossier-alert">⚠ ${d.alert}</div>` : ''}${links.length ? html`<div class="gdelt-links">${links.map((l) => html`<a href="${l.href}" target="_blank" rel="noopener noreferrer">${l.label} ↗</a>`)}</div>` : ''}</div>`
        : ''
    }
    ${d.body ? html`<div class="gdelt-links">${d.body}</div>` : ''}
    ${d.actions?.length ? html`<div class="dossier-actions">${d.actions.map((a) => html`<button type="button" class="dossier-btn ${a.active ? 'active' : ''}" data-action="${a.id}">${a.label}</button>`)}</div>` : ''}
  `;
}

function targetMarker(coords) {
  const el = document.createElement('div');
  el.className = 'target-ring';
  return new maplibregl.Marker({ element: el }).setLngLat(coords).addTo(ctx.map);
}

/** Smooth camera move: only when the target is off-centre; never zooms the user out. */
function frameTarget(coords) {
  const map = ctx.map;
  const p = map.project(coords);
  const { width, height } = map.getContainer().getBoundingClientRect();
  const inner = p.x > width * 0.2 && p.x < width * 0.8 && p.y > height * 0.2 && p.y < height * 0.8;
  if (inner) return;
  map.flyTo({ center: coords, zoom: Math.max(map.getZoom(), 3.4), curve: 1.5, speed: 0.9, essential: false });
}

/**
 * @param spec { id, coords, build(expanded) => data, onAction(actionId, controller), onClose, keepView }
 * build() is called again on update() so live fields refresh.
 */
export function openDossier(spec) {
  closeDossier();
  let expanded = false;
  let coords = spec.coords.slice();
  const body = $('dossier-body');
  const paint = () => {
    const data = spec.build(expanded);
    $('dossier-kicker').textContent = (data.kicker || String(data.title).split('//')[0] || 'BERSAGLIO').trim().toUpperCase();
    body.innerHTML = String(renderBody(data, expanded));
  };
  const ctl = {
    id: spec.id,
    onClose: spec.onClose,
    update: paint,
    handleAction(action) {
      if (action === 'expand') expanded = !expanded;
      else spec.onAction?.(action, ctl);
      paint();
    },
    setLngLat(c) {
      coords = c;
      marker?.setLngLat(c);
    },
    popup: {
      getLngLat: () => ({ lng: coords[0], lat: coords[1] }),
      setLngLat: (c) => ctl.setLngLat(c),
      remove: closeDossier,
      getElement: () => $('dossier-card')
    }
  };
  active = ctl;
  paint();
  $('dossier-card').classList.add('open');
  marker = targetMarker(coords);
  if (!spec.keepView && !isMobile()) frameTarget(coords);
  return ctl;
}

export function initDossier() {
  $('dossier-close').addEventListener('click', closeDossier);
  $('dossier-body').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn || !active) return;
    e.stopPropagation();
    active.handleAction(btn.dataset.action);
  });
}

export const expandAction = (expanded) => ({ id: 'expand', label: expanded ? 'RIDUCI' : 'ESPANDI', active: expanded });
