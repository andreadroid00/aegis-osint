import { ctx } from '../core/ctx.js';
import { html } from '../lib/escape.js';
import { aircraftTools } from '../layers/aircraft.js';
import { shipTools } from '../layers/ships.js';
import { satTools } from '../layers/satellites.js';

const $ = (id) => document.getElementById(id);
let timer = null;
let seq = 0;
let targets = [];
let places = [];
let note = ''; // geocoder status line: searching / no results / offline

function close() {
  note = '';
  $('geo-results').classList.remove('open');
  $('geo-results').innerHTML = '';
}

function localMatches(q) {
  return [...aircraftTools.find(q), ...satTools.find(q), ...shipTools.find(q)].slice(0, 10);
}

function render() {
  if (!targets.length && !places.length && !note) return close();
  const out = html`
    ${
      targets.length
        ? html`<div class="search-group-hdr">BERSAGLI LIVE: RADAR, ORBITE, AIS (${targets.length})</div>${targets.map(
            (t, i) => html`
      <div class="search-item" data-target="${i}"><div class="search-main"><strong class="search-title">${t.title}</strong><div class="search-sub">${t.sub}</div></div><span class="search-badge" style="color:${t.badgeColor};">${t.badge}</span></div>`
          )}`
        : ''
    }
    ${note ? html`<div class="search-empty" role="status">${note}</div>` : ''}
    ${
      places.length
        ? html`<div class="search-group-hdr">LUOGHI E SETTORI</div>${places.map(
            (p, i) => html`
      <div class="search-item" data-place="${i}"><span>${p.display_name}</span><span class="search-badge" style="color:var(--green);">GEO</span></div>`
          )}`
        : ''
    }`;
  $('geo-results').innerHTML = String(out);
  $('geo-results').classList.add('open');
}

export function initSearchBar() {
  const input = $('geo-search');
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    const mySeq = ++seq;
    if (q.length < 2) return close();
    targets = localMatches(q.toUpperCase());
    places = [];
    note = q.length < 3 ? '' : 'Cerco luoghi…';
    render();
    if (q.length < 3) return;
    // Nominatim usage policy: max 1 req/s, debounced, identifiable via Referer header.
    timer = setTimeout(async () => {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
        const items = await res.json();
        if (mySeq !== seq) return;
        places = (Array.isArray(items) ? items : []).filter((i) => Number.isFinite(Number(i.lat)) && Number.isFinite(Number(i.lon)));
        targets = localMatches(input.value.trim().toUpperCase());
        note = places.length || targets.length ? '' : `Nessun risultato per “${q}”. Prova un luogo, un callsign o un nome di nave.`;
        render();
      } catch {
        if (mySeq !== seq) return;
        note = targets.length ? 'Ricerca luoghi non disponibile: restano i bersagli live.' : 'Ricerca luoghi non disponibile (rete?). Puoi cercare voli, navi e satelliti.';
        render();
      }
    }, 450);
  });
  input.addEventListener('keydown', (e) => e.key === 'Escape' && (close(), input.blur()));
  $('geo-results').addEventListener('click', (e) => {
    const t = e.target.closest('[data-target]');
    const p = e.target.closest('[data-place]');
    if (t) {
      const item = targets[Number(t.dataset.target)];
      close();
      input.blur();
      ctx.map.flyTo({ center: [item.lon, item.lat], zoom: item.kind === 'sat' ? 3.5 : Math.max(ctx.map.getZoom(), 8.2), speed: 1.5 });
      item.open?.();
      ctx.log(`TARGET ACQUIRED: ${item.title}`);
    } else if (p) {
      const it = places[Number(p.dataset.place)];
      close();
      input.value = String(it.display_name).split(',')[0];
      input.blur();
      ctx.flyTo(Number(it.lon), Number(it.lat), 9.5);
    }
  });
  document.addEventListener('click', (e) => !e.target.closest('.search-box') && close());
}
