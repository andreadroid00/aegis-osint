// Right-click (or long-press) on the map: area actions. Everything is built with textContent.
import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import { areaBriefing } from './areaBriefing.js';
import { showPassesAt } from '../layers/satellites.js';
import { startWhatIf } from '../layers/whatif.js';
import { addAoi } from '../core/aoi.js';
import { setOpen } from './panels.js';
import { fmtCoord } from '../lib/format.js';

let menu = null;
const geoCache = new Map();

function hide() {
  if (menu) menu.hidden = true;
}

/** Reverse geocode (Nominatim, user-triggered only: one request per opened menu). Returns a short place name or ''. */
async function placeName(lat, lon) {
  const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
  if (geoCache.has(key)) return geoCache.get(key);
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=5&accept-language=it&lat=${lat}&lon=${lon}`, {
      headers: { Accept: 'application/json' }
    });
    const j = await res.json();
    const name = j?.name || String(j?.display_name || '').split(',')[0] || '';
    geoCache.set(key, name);
    return name;
  } catch {
    return '';
  }
}

function open(lngLat, x, y) {
  if (store.get().tool) return;
  const { lng, lat } = lngLat;
  let label = '';
  menu.replaceChildren();
  const hdr = document.createElement('div');
  hdr.className = 'ctx-hdr';
  hdr.textContent = fmtCoord(lat, lng);
  menu.appendChild(hdr);
  const item = (text, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', () => {
      hide();
      fn();
    });
    menu.appendChild(b);
  };
  item('Briefing AI dell’area (250 km)', () => areaBriefing(lat, lng, 250, label));
  item('Passaggi satellitari qui', () => showPassesAt(lng, lat));
  item('WHAT-IF centrato qui', () => startWhatIf(lng, lat));
  item('Crea area di interesse (R 100 km)', () => {
    const a = addAoi({ type: 'circle', lon: lng, lat, radiusKm: 100 }, label ? `AOI ${label}` : undefined);
    if (a) {
      setOpen('aoi-panel', true);
      ctx.toast?.(`${a.name} creata`);
    }
  });
  item('Copia coordinate', () =>
    navigator.clipboard
      ?.writeText(`${lat.toFixed(5)}, ${lng.toFixed(5)}`)
      .then(() => ctx.toast?.('Coordinate copiate'))
      .catch(() => {})
  );
  menu.hidden = false;
  const w = menu.offsetWidth;
  const h = menu.offsetHeight;
  menu.style.left = `${Math.min(x, innerWidth - w - 8)}px`;
  menu.style.top = `${Math.min(y, innerHeight - h - 8)}px`;
  menu.querySelector('button')?.focus({ preventScroll: true });
  placeName(lat, lng).then((n) => {
    if (!n || menu.hidden) return;
    label = n;
    hdr.textContent = `${n.toUpperCase()} · ${fmtCoord(lat, lng)}`;
  });
}

export function initContextMenu() {
  menu = document.createElement('div');
  menu.className = 'ctx-menu glass';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  document.body.appendChild(menu);
  const map = ctx.map;
  map.on('contextmenu', (e) => {
    e.preventDefault?.();
    open(e.lngLat, e.originalEvent.clientX, e.originalEvent.clientY);
  });
  // touch screens: long-press
  const canvas = map.getCanvasContainer();
  let timer = 0;
  let start = null;
  canvas.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length !== 1) return;
      start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      timer = setTimeout(() => {
        const r = canvas.getBoundingClientRect();
        open(map.unproject([start.x - r.left, start.y - r.top]), start.x, start.y);
      }, 600);
    },
    { passive: true }
  );
  const cancel = () => clearTimeout(timer);
  canvas.addEventListener('touchend', cancel);
  canvas.addEventListener('touchcancel', cancel);
  canvas.addEventListener(
    'touchmove',
    (e) => {
      if (start && Math.hypot(e.touches[0].clientX - start.x, e.touches[0].clientY - start.y) > 10) cancel();
    },
    { passive: true }
  );
  document.addEventListener('pointerdown', (e) => !menu.contains(e.target) && hide(), true);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && hide());
  map.on('movestart', hide);
}
