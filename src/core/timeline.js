// 72 h timeline: scrub or play the last three days. FIRMS and GPS jamming come from the hourly snapshots of the data
// pipeline, earthquakes from the USGS week feed, Fusion Alerts are recomputed on that archive and the Tension
// Score is read from this device's own history. Live-only feeds are NOT reconstructed: aircraft, ships and
// satellites are hidden while replaying (they would show today's positions at a past instant), the other live
// layers and the news stay and the bar says so.
import { store } from './store.js';
import { ctx } from './ctx.js';
import * as registry from './layerRegistry.js';
import { every, cancel } from './scheduler.js';
import { tensionHistory } from './tension.js';
import { HOUR, WINDOW_H, msToStamp, parseIndex, snapshotAt, timelineRange, firmsFromSnapshot, gpsFromSnapshot, quakesAt, tensionAt, formatInstant } from '../lib/timeline.js';

const $ = (id) => document.getElementById(id);
const EMPTY = { type: 'FeatureCollection', features: [] };
const MAX_CACHE = 80;

let index = null; // { firms: [ms], gpsjam: [ms] } | 'error'
let indexPromise = null;
let range = timelineRange(Date.now());
let token = 0;
let debounceTimer = 0;
let playing = false;
const cache = new Map(); // "firms:2026122014" -> snapshot | null

async function loadIndex() {
  indexPromise ||= fetch('/api/data/hist_index')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((j) => (index = parseIndex(j)))
    .catch(() => (index = 'error'));
  return indexPromise;
}

async function loadSnapshot(kind, ms) {
  const key = `${kind}:${msToStamp(ms)}`;
  if (cache.has(key)) return cache.get(key);
  let snap = null;
  try {
    const r = await fetch(`/api/data/hist_${kind}_${msToStamp(ms)}`);
    if (r.ok) snap = await r.json();
  } catch {
    /* offline: reported below */
  }
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
  cache.set(key, snap);
  return snap;
}

// Live-only map layers: they have no archive, so a past instant would show TODAY's positions. Hidden in replay.
export const LIVE_ONLY = ['aircraft', 'ships', 'satellites'];
const LIVE_NOTE = 'voli, navi e satelliti nascosti (nessun archivio) · notizie, conflitti, outage, meteo e webcam restano live';

const hoursToTime = (h) => (h >= WINDOW_H ? null : range.min + h * HOUR);

function paintReadout(t, notes) {
  const range$ = $('tl-range');
  const live = t == null;
  $('tl-time').textContent = live ? 'LIVE' : formatInstant(t);
  range$.setAttribute('aria-valuetext', live ? 'adesso (live)' : formatInstant(t));
  $('tl-note').textContent = notes;
  $('tl-note').title = notes; // the line is ellipsised in the bar
  $('tl-live').disabled = live;
  document.body.classList.toggle('replay', !live);
  const tag = document.querySelector('.brand .sys-tag');
  if (tag) tag.textContent = live ? 'LIVE' : 'ARCHIVIO';
}

function applyQuakes(t) {
  const q = registry.get('earthquakes');
  if (!q?.getLiveData) return;
  const qFc = quakesAt(q.getLiveData(), t);
  q.setReplay(qFc, `ARCHIVIO ${formatInstant(t)} · ${qFc.features.length} EVENTI (USGS, 7 GIORNI)`);
}

async function apply(t) {
  const mine = ++token;
  if (t == null) {
    for (const id of ['firms', 'gpsjam', 'earthquakes']) registry.get(id)?.setReplay?.(null);
    registry.suspendLayers(LIVE_ONLY, false);
    store.set({ timeline: { t: null } });
    paintReadout(null, 'voli, navi e satelliti sono solo live: in archivio vengono nascosti');
    return;
  }
  if (index === 'error') {
    paintReadout(t, `archivio non raggiungibile: solo sismi · ${LIVE_NOTE}`);
  }
  const fT = index && index !== 'error' ? snapshotAt(index.firms, t) : null;
  const gT = index && index !== 'error' ? snapshotAt(index.gpsjam, t) : null;
  const [fSnap, gSnap, { cellToLatLng }] = await Promise.all([fT ? loadSnapshot('firms', fT) : null, gT ? loadSnapshot('gpsjam', gT) : null, import('h3-js')]);
  if (mine !== token) return; // a newer seek superseded this one
  const label = (name, snap, ms, n) =>
    snap ? `ARCHIVIO ${formatInstant(t)} · SNAPSHOT ${formatInstant(ms)} · ${n} ${name}` : `ARCHIVIO ${formatInstant(t)} · NESSUNO SNAPSHOT DISPONIBILE FINO A QUESTO ISTANTE`;
  const fFc = fSnap ? firmsFromSnapshot(fSnap) : EMPTY;
  const gFc = gSnap ? gpsFromSnapshot(gSnap, cellToLatLng) : EMPTY;
  registry.get('firms')?.setReplay?.(fFc, label('HOTSPOT', fSnap, fT, fFc.features.length));
  registry.get('gpsjam')?.setReplay?.(gFc, label('CELLE', gSnap, gT, gFc.features.length));
  applyQuakes(t);
  registry.suspendLayers(LIVE_ONLY, true);
  store.set({ timeline: { t } });
  const tn = tensionAt(tensionHistory(), t);
  paintReadout(t, `${tn ? `TENSION ${tn.score}/100 (storico di questo dispositivo)` : 'TENSION non registrata in questo istante'} · ${LIVE_NOTE}`);
}

function seekHours(h, { immediate = false } = {}) {
  const t = hoursToTime(h);
  $('tl-range').value = String(Math.min(WINDOW_H, Math.max(0, h)));
  clearTimeout(debounceTimer);
  if (immediate) return apply(t);
  debounceTimer = setTimeout(() => apply(t), 120); // dragging fires many input events
}

export function stopPlay() {
  playing = false;
  cancel('timeline-play');
  const b = $('tl-play');
  b.textContent = '▶';
  b.setAttribute('aria-label', 'Riproduci');
  b.setAttribute('aria-pressed', 'false');
}

function startPlay() {
  playing = true;
  const b = $('tl-play');
  b.textContent = '❚❚';
  b.setAttribute('aria-label', 'Pausa');
  b.setAttribute('aria-pressed', 'true');
  if (Number($('tl-range').value) >= WINDOW_H) seekHours(0, { immediate: true });
  every(
    'timeline-play',
    () => {
      const next = Number($('tl-range').value) + 1;
      seekHours(next, { immediate: true });
      if (next >= WINDOW_H) stopPlay();
    },
    900
  );
}

export async function openTimeline() {
  $('timeline').hidden = false;
  $('btn-timeline')?.classList.add('active');
  range = timelineRange(Date.now());
  await loadIndex();
  if (index === 'error') paintReadout(hoursToTime(Number($('tl-range').value)), 'archivio snapshot non raggiungibile');
  else if (!index.firms.length && !index.gpsjam.length) paintReadout(null, 'archivio snapshot ancora vuoto: solo sismi');
}

export function closeTimeline() {
  stopPlay();
  clearTimeout(debounceTimer);
  $('timeline').hidden = true;
  $('btn-timeline')?.classList.remove('active');
  $('tl-range').value = String(WINDOW_H);
  return apply(null);
}

/** For shared links: jump to an instant (epoch ms) inside the window. */
export async function seekInstant(t) {
  if (!Number.isFinite(t)) return;
  await openTimeline();
  const h = Math.round((t - range.min) / HOUR);
  if (h < 0 || h >= WINDOW_H) return; // outside the 72 h window: stay live
  await seekHours(h, { immediate: true });
}

export const timelineTools = { seekHours: (h) => seekHours(h, { immediate: true }), cacheSize: () => cache.size };

export function initTimeline() {
  const input = $('tl-range');
  input.max = String(WINDOW_H);
  input.value = String(WINDOW_H);
  input.addEventListener('input', () => {
    stopPlay();
    seekHours(Number(input.value));
  });
  $('tl-play').addEventListener('click', () => (playing ? stopPlay() : startPlay()));
  $('tl-live').addEventListener('click', () => {
    stopPlay();
    seekHours(WINDOW_H, { immediate: true });
  });
  $('tl-close').addEventListener('click', closeTimeline);
  $('btn-timeline')?.addEventListener('click', () => ($('timeline').hidden ? openTimeline() : closeTimeline()));
  // the quake feed may arrive after a shared link asked for a past instant: slice it again when it does
  store.subscribe((s, patch) => patch.stats?.earthquakes && s.timeline?.t != null && applyQuakes(s.timeline.t));
  ctx.log('TIMELINE 72H PRONTA');
}
