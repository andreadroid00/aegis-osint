// Popup "dossier": structured data in, escaped HTML out. Actions are delegated (no inline handlers).
import { maplibregl } from '../core/map.js';
import { ctx } from '../core/ctx.js';
import { html, safeUrl } from '../lib/escape.js';

const safeColor = c => (/^#[0-9a-f]{3,8}$/i.test(c || '') || /^var\(--[a-z-]+\)$/.test(c || '') ? c : '');
let active = null;

export function closeDossier() {
  if (active) active.popup.remove();
  active = null;
}

export const activeDossier = () => active;

function renderBody(d, expanded) {
  const row = ([k, v, color]) => html`<div class="dossier-row"><span class="dossier-k">${k}:</span><span class="dossier-v" style="${color ? `color:${safeColor(color)}` : ''}">${v}</span></div>`;
  const links = (d.links || []).map(l => ({ href: safeUrl(l.href), label: l.label })).filter(l => l.href);
  return html`
    <div class="dossier-hdr">${d.badge ? html`<span style="color:#ff2a4b;">[${d.badge}]</span> ` : ''}${d.title}</div>
    ${(d.rows || []).map(row)}
    ${expanded && d.extra
      ? html`<div class="dossier-extra">${d.extra.map(row)}${d.alert ? html`<div class="dossier-alert">⚠ ${d.alert}</div>` : ''}${links.length ? html`<div class="gdelt-links">${links.map(l => html`<a href="${l.href}" target="_blank" rel="noopener noreferrer">${l.label} ↗</a>`)}</div>` : ''}</div>`
      : ''}
    ${d.body ? html`<div class="gdelt-links">${d.body}</div>` : ''}
    ${d.actions?.length
      ? html`<div class="dossier-actions">${d.actions.map(a => html`<button type="button" class="dossier-btn ${a.active ? 'active' : ''}" data-action="${a.id}">${a.label}</button>`)}</div>`
      : ''}
  `;
}

/**
 * @param spec { id, coords, build(expanded) => data, onAction(actionId, controller), keepOpen }
 * build() is called again on update() so live fields refresh.
 */
export function openDossier(spec) {
  closeDossier();
  let expanded = false;
  const popup = new maplibregl.Popup({ maxWidth: '320px' }).setLngLat(spec.coords).setHTML(String(renderBody(spec.build(expanded), expanded))).addTo(ctx.map);
  const ctl = {
    id: spec.id,
    popup,
    update() {
      popup.setHTML(String(renderBody(spec.build(expanded), expanded)));
    },
    setLngLat: c => popup.setLngLat(c)
  };
  popup.getElement().addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    e.stopPropagation();
    if (btn.dataset.action === 'expand') expanded = !expanded;
    else spec.onAction?.(btn.dataset.action, ctl);
    ctl.update();
  });
  popup.on('close', () => {
    if (active === ctl) active = null;
    spec.onClose?.();
  });
  active = ctl;
  return ctl;
}

export const expandAction = expanded => ({ id: 'expand', label: expanded ? 'RIDUCI' : 'ESPANDI', active: expanded });
