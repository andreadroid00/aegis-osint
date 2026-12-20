import { ctx } from '../core/ctx.js';
import { safeUrl } from '../lib/escape.js';

let cams = [];
let active = null;
const $ = (id) => document.getElementById(id);

// Only Windy players may be framed; everything else falls back to the still image.
const playerOk = (u) => {
  const s = safeUrl(u);
  if (!s) return '';
  try {
    const h = new URL(s).hostname;
    return new URL(s).protocol === 'https:' && (h === 'windy.com' || h.endsWith('.windy.com')) ? s : '';
  } catch {
    return '';
  }
};

export function setCams(list) {
  cams = list;
  const sw = $('cctv-switcher');
  sw.replaceChildren(
    ...cams.slice(0, 20).map((w) => {
      const b = document.createElement('button');
      b.className = 'cctv-chip';
      b.dataset.id = w.id;
      b.title = w.title;
      b.textContent = w.city || w.title;
      b.addEventListener('click', () => openCctv(w, true));
      return b;
    })
  );
}

function setMode(m) {
  if (!active) return;

  const iframe = $('cctv-iframe');
  const img = $('cctv-img');
  const url = playerOk(active.live) || playerOk(active.day);
  if (m === 'player' && url) {
    iframe.style.display = 'block';
    img.style.display = 'none';
    iframe.src = url;
  } else {
    iframe.style.display = 'none';
    iframe.src = '';
    img.style.display = 'block';
    img.src = safeUrl(active.img);
  }
  $('btn-cam-player').classList.toggle('active', m === 'player' && !!url);
  $('btn-cam-img').classList.toggle('active', !(m === 'player' && url));
}

export function openCctv(cam, fly = false) {
  active = cam;
  const loc = [cam.city, cam.country].filter(Boolean).join(', ');
  const feed = cam.live ? 'LIVE STREAM' : cam.day ? '24H TIMELAPSE / HD' : 'HD SNAPSHOT';
  $('cctv-title').textContent = cam.title.toUpperCase();
  $('cctv-meta').textContent = `${loc ? loc + ' | ' : ''}${cam.lat.toFixed(3)}°, ${cam.lon.toFixed(3)}° | ${feed}`;
  $('cctv-modal').classList.add('open');
  document.querySelectorAll('.cctv-chip').forEach((c) => c.classList.toggle('active', c.dataset.id === cam.id));
  setMode(cam.live || cam.day ? 'player' : 'img');
  if (fly) ctx.map.flyTo({ center: [cam.lon, cam.lat], zoom: Math.max(ctx.map.getZoom(), 8), speed: 1.4 });
  ctx.log(`CCTV LOCKED: ${cam.title}`);
}

export function openFirstCam() {
  if (cams.length) openCctv(cams[0]);
  else ctx.log('NESSUNA WEBCAM IN QUESTO SETTORE', 'warn');
}

export function closeCctv() {
  $('cctv-modal').classList.remove('open');
  $('cctv-iframe').src = '';
}

export const findCam = (id) => cams.find((c) => c.id === id);

export function initCctv() {
  $('btn-cam-player').addEventListener('click', () => setMode('player'));
  $('btn-cam-img').addEventListener('click', () => setMode('img'));
  $('btn-cam-close').addEventListener('click', closeCctv);
}
