import { ctx } from '../core/ctx.js';
import { store, setStats } from '../core/store.js';
import { schedule, trigger, every } from '../core/scheduler.js';
import { html, safeUrl } from '../lib/escape.js';
import { formatRelativeTime } from '../lib/format.js';

const ui = { channel: 'critical', query: '', expanded: new Set() };
const BREAKING_MS = 2 * 3600_000;
const $ = (id) => document.getElementById(id);

const isBreaking = (n) => Date.now() - n.ts <= BREAKING_MS;

// Cards are keyed by id + a signature of what they show: an update touches only cards that changed,
// existing nodes are moved (not rebuilt), so thumbnails are not re-requested.
const cards = new Map(); // id -> { sig, el }

function cardHtml(a, exp, brk, rel) {
  const img = safeUrl(a.imgUrl);
  const link = safeUrl(a.link);
  return html`
      <div class="news-card ${a.critical ? 'is-critical' : brk ? 'is-breaking' : ''} ${exp ? 'expanded' : ''}" data-id="${a.id}">
        <div class="news-card-top" data-toggle-id="${a.id}">
          ${img ? html`<img class="news-thumb" src="${img}" width="84" height="64" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" />` : ''}
          <div class="news-body">
            <div class="news-meta">
              <div class="news-pills"><span class="news-src">${a.src}</span>${a.critical ? html`<span class="news-pill crit">CRITICA</span>` : ''}${brk ? html`<span class="news-pill brk">ULTIMA ORA</span>` : ''}</div>
              <span class="news-time">${rel}</span>
            </div>
            <div class="news-title">${a.title}</div>
            ${a.desc ? html`<div class="news-desc">${a.desc}</div>` : ''}
          </div>
        </div>
        <div class="news-card-actions">
          <div class="news-actions-left">
            <button type="button" class="news-mini-btn" data-toggle-id="${a.id}" aria-expanded="${exp ? 'true' : 'false'}">${exp ? 'RIDUCI' : 'ESPANDI'}</button>
            ${a.geo ? html`<button type="button" class="news-mini-btn map-btn" data-fly="${a.geo.lon},${a.geo.lat},${a.geo.zoom}">📍 ${a.geo.label}</button>` : ''}
          </div>
          ${link ? html`<a class="news-mini-btn" href="${link}" target="_blank" rel="noopener noreferrer">APRI FONTE ↗</a>` : ''}
        </div>
      </div>`;
}

function render() {
  const list = $('news-list');
  const q = ui.query.trim().toLowerCase();
  let items = store.get().news.items;
  if (ui.channel === 'critical') items = items.filter((n) => n.critical);
  else if (ui.channel === 'breaking') items = items.filter(isBreaking);
  else items = items.filter((n) => n.category === ui.channel);
  if (q) items = items.filter((n) => `${n.title} ${n.desc} ${n.src}`.toLowerCase().includes(q));

  if (!items.length) {
    cards.clear();
    list.innerHTML = String(html`<div class="news-empty">${store.get().news.items.length ? 'NESSUNA NOTIZIA IN QUESTA CATEGORIA' : 'IN ATTESA DEI FEED...'}</div>`);
    return;
  }
  const tpl = document.createElement('template');
  const seen = new Set();
  const nodes = items.slice(0, 45).map((a) => {
    const exp = ui.expanded.has(a.id);
    const brk = isBreaking(a);
    const rel = formatRelativeTime(a.ts);
    const sig = `${a.title}|${a.desc}|${a.imgUrl}|${a.critical}|${brk}|${exp}|${rel}|${a.geo?.label || ''}`;
    seen.add(a.id);
    const cur = cards.get(a.id);
    if (cur && cur.sig === sig) return cur.el;
    tpl.innerHTML = String(cardHtml(a, exp, brk, rel));
    const el = tpl.content.firstElementChild;
    cards.set(a.id, { sig, el });
    return el;
  });
  for (const id of cards.keys()) if (!seen.has(id)) cards.delete(id);
  // skip the DOM write entirely when order and nodes are unchanged
  const kids = list.children;
  if (kids.length === nodes.length && nodes.every((n, i) => kids[i] === n)) return;
  list.replaceChildren(...nodes);
}

async function load() {
  const res = await fetch('/api/news');
  const json = await res.json();
  if (!json.ok) throw new Error(json.message || json.error);
  store.set({ news: { items: json.data.items, fetchedAt: json.data.fetchedAt, feeds: json.data.feeds } });
  const crit = json.data.items.filter((n) => n.critical).length;
  const brk = json.data.items.filter(isBreaking).length;
  $('crit-badge').textContent = crit;
  $('brk-badge').textContent = brk;
  setStats('news', { total: json.data.items.length, critical: crit, breaking: brk });
  render();
}

export function initNewsPanel() {
  $('news-list').addEventListener('click', (e) => {
    const fly = e.target.closest('[data-fly]');
    if (fly) {
      e.stopPropagation();
      const [lon, lat, zoom] = fly.dataset.fly.split(',').map(Number);
      ctx.flyTo(lon, lat, zoom);
      return;
    }
    const t = e.target.closest('[data-toggle-id]');
    if (t && !e.target.closest('a')) {
      const id = t.dataset.toggleId;
      ui.expanded.has(id) ? ui.expanded.delete(id) : ui.expanded.add(id);
      render();
    }
  });
  document.querySelector('.news-tabs-grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-channel]');
    if (!b) return;
    ui.channel = b.dataset.channel;
    document.querySelectorAll('.news-tabs-grid .btn-tac').forEach((x) => x.classList.toggle('active', x === b));
    render();
  });
  $('news-search-input').addEventListener('input', (e) => {
    ui.query = e.target.value;
    render();
  });
  $('btn-news-sync').addEventListener('click', () => trigger('news').then(() => ctx.log('WIRE SYNCED')));
  schedule(
    'news',
    async () => {
      try {
        await load();
      } catch (e) {
        ctx.log(`WIRE ERROR: ${e.message}`, 'err');
        $('news-list').dataset.err = '1';
        throw e;
      }
    },
    { interval: 120_000 }
  );
  every('news-relative-time', render, 60_000); // refresh relative times (only changed cards are touched)
}
