// Top bar modes, sector jumps, status bar (clock, cursor, fps), performance mode, intel panel expand, AI box toggles.
import { every } from '../core/scheduler.js';
import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import * as registry from '../core/layerRegistry.js';
import { setGlobe, setTheme } from '../core/map.js';
import { setTool } from '../layers/whatif.js';
import { satTools } from '../layers/satellites.js';
import { utcClock, fmtCoord } from '../lib/format.js';
import { closeDossier } from './dossier.js';
import { resetLayout, setOpen, isMobile } from './panels.js';

const $ = (id) => document.getElementById(id);
const toggleMode = (btn, on) => {
  btn.classList.toggle('active', on);
  btn.setAttribute('aria-pressed', String(on));
};

function setExpanded(v) {
  $('intel-panel').classList.toggle('expanded-right', v);
  $('btn-expand-right').textContent = v ? '⤡' : '⤢';
  $('btn-expand-right').classList.toggle('active', v);
  if (v) $('intel-panel').style.cssText = '';
}

export function setPerf(on) {
  store.set({ perf: on });
  document.body.classList.toggle('perf', on);
  $('btn-perf')?.setAttribute('aria-pressed', String(on));
  $('btn-perf')?.classList.toggle('on', on);
  try {
    localStorage.setItem('aegis_perf', on ? '1' : '0');
  } catch {
    /* private mode */
  }
}

// Performance SUGGESTION (not automatic any more, see docs/DECISIONS.md): if the average frame time stays above
// 40 ms for 3 consecutive seconds (visible tab, after the first 8 s of boot), a toast offers performance mode;
// one tap switches it on. Once per session; nothing changes unless the user asks. Opt out: aegis_autoperf = '0'.
export const AUTO_PERF = { frameMs: 40, seconds: 3, graceMs: 8000 };
function initAutoPerf() {
  if (localStorage.getItem('aegis_autoperf') === '0') return;
  const t0 = performance.now();
  let last = t0;
  let acc = 0;
  let n = 0;
  let slow = 0;
  let done = false;
  const loop = (t) => {
    if (done) return;
    const dt = t - last;
    last = t;
    if (!document.hidden && dt < 1000 && t - t0 > AUTO_PERF.graceMs) {
      acc += dt;
      n++;
      if (acc >= 1000) {
        slow = acc / n > AUTO_PERF.frameMs ? slow + 1 : 0;
        acc = 0;
        n = 0;
        if (slow >= AUTO_PERF.seconds && !store.get().perf) {
          done = true;
          ctx.toast?.('Mappa lenta. Tocca qui per la modalità prestazioni: spegne glow, scie ed estrusioni.', {
            ms: 12000,
            onClick: () => setPerf(true)
          });
          ctx.log?.('PERF: frame time > 40 ms per 3 s, suggerita la modalità prestazioni', 'warn');
          return;
        }
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function initFps() {
  if (!/[?&]debug\b/.test(location.search) && !import.meta.env.DEV) return;
  const el = $('fps-display');
  el.hidden = false;
  let frames = 0;
  let t0 = performance.now();
  const win = [];
  const frameMs = [];
  const loop = (t) => {
    frames++;
    if (t - t0 >= 1000) {
      const fps = Math.round((frames * 1000) / (t - t0));
      frameMs.push((t - t0) / frames);
      if (frameMs.length > 30) frameMs.shift();
      win.push(fps);
      if (win.length > 30) win.shift();
      const avg = Math.round(win.reduce((a, b) => a + b, 0) / win.length);
      const min = Math.min(...win);
      el.textContent = `${fps} fps · media ${avg} · min ${min}`;
      el.title = 'Ultimi 30 s';
      ctx.fps = fps;
      const sorted = [...frameMs].sort((a, b) => a - b);
      ctx.fpsSummary = `FPS media ${avg} min ${min} · frame p95 ${Math.round(sorted[Math.floor(sorted.length * 0.95)] || 0)} ms (30 s)`;
      frames = 0;
      t0 = t;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// Theme toggle: the label is a fixed noun ("Tema chiaro"), the state is aria-pressed (never a label that names the other state).
function paintTheme(theme) {
  const light = theme === 'light';
  $('btn-theme').classList.toggle('active', light);
  $('btn-theme').setAttribute('aria-pressed', String(light));
  $('btn-theme').title = light ? 'Torna al tema scuro' : 'Passa al tema chiaro';
}

// Feed health badge next to the brand: LIVE / PARZIALE / OFFLINE follow what the layers actually report.
// Replay (ARCHIVIO) and offline (core/offline.js) own the text while they are active.
export function feedHealth(statuses) {
  const st = Object.values(statuses).map((x) => x?.state);
  const ok = st.filter((x) => x === 'live').length;
  const err = st.filter((x) => x === 'error').length;
  if (!err) return 'live';
  return ok ? 'partial' : 'down';
}
const HEALTH_TEXT = { live: 'LIVE', partial: 'PARZIALE', down: 'FEED KO' };
function paintHealth(s) {
  const tag = $('sys-tag');
  if (!tag) return;
  const h = feedHealth(Object.fromEntries(Object.entries(s.layerStatus).filter(([id]) => registry.isVisible(id))));
  tag.dataset.health = h;
  if (s.timeline?.t || s.offline) return;
  tag.textContent = HEALTH_TEXT[h];
}

// Phones: Vista/Analisi/Output groups sit behind an "Altro" disclosure so the bar never overflows.
function initModeMenu() {
  const more = $('btn-more');
  const set = (open) => {
    $('map-modes').classList.toggle('open', open);
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? 'Altro ▴' : 'Altro ▾';
  };
  more.addEventListener('click', () => set(!$('map-modes').classList.contains('open')));
  // the menu is a popover: outside press, Escape, or opening a panel dismisses it
  document.addEventListener('pointerdown', (e) => $('map-modes').classList.contains('open') && !e.target.closest('#map-modes') && set(false));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && $('map-modes').classList.contains('open') && (set(false), more.focus()));
  $('btn-palette').textContent = matchMedia('(pointer: coarse)').matches ? 'Comandi' : /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent) ? '⌘K' : 'Ctrl K';
}

export function initChrome() {
  setPerf(localStorage.getItem('aegis_perf') === '1');
  $('btn-perf').addEventListener('click', () => setPerf(!store.get().perf));
  initFps();
  if (!store.get().perf) initAutoPerf();

  $('btn-expand-right').addEventListener('click', () => setExpanded(!$('intel-panel').classList.contains('expanded-right')));
  $('btn-ai-toggle').addEventListener('click', () => {
    const box = $('ai-intel-box');
    if (box.classList.contains('ai-full')) {
      box.classList.remove('ai-full');
      $('intel-panel').classList.remove('ai-full-mode');
      $('btn-ai-expand').textContent = '⤢ AI';
    }
    $('btn-ai-toggle').textContent = $('ai-intel-body').classList.toggle('collapsed') ? '◀' : '▼';
  });
  $('btn-ai-expand').addEventListener('click', () => {
    $('ai-intel-body').classList.remove('collapsed');
    $('btn-ai-toggle').textContent = '▼';
    const full = $('ai-intel-box').classList.toggle('ai-full');
    $('intel-panel').classList.toggle('ai-full-mode', full);
    $('btn-ai-expand').textContent = full ? '⤡ NEWS' : '⤢ AI';
    $('btn-ai-expand').classList.toggle('active', full);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (store.get().tool === 'whatif') setTool(null);
    if ($('intel-panel').classList.contains('expanded-right')) setExpanded(false);
    closeDossier();
  });

  // sector jumps (delegated, only inside the layers panel)
  $('sidebar').addEventListener('click', (e) => {
    const f = e.target.closest('[data-fly]');
    if (f) {
      const [lon, lat, zoom] = f.dataset.fly.split(',').map(Number);
      ctx.flyTo(lon, lat, zoom);
    }
    if (e.target.closest('#btn-reset-layout')) resetLayout();
  });
  $('btn-iss').addEventListener('click', () => {
    const iss = satTools.issCoords();
    if (iss) {
      ctx.map.flyTo({ center: iss, zoom: 3.5, speed: 1.2, curve: 1.5 });
      ctx.log('LOCKED ON ISS');
    } else ctx.log('ISS NON DISPONIBILE (TLE ASSENTI)', 'warn');
  });

  // mode buttons
  const modeLayer = { terminator: 'terminator', imagery: 'imagery', terrain: 'terrain' };
  $('map-modes').addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (!b) return;
    const m = b.dataset.mode;
    if (m === 'anomalies') {
      const on = !store.get().anomaliesOnly;
      store.set({ anomaliesOnly: on });
      toggleMode(b, on);
      registry.get('aircraft').refilter();
      ctx.log(on ? 'ANOMALIES ONLY MODE: ACTIVE (MIL / EMG / HIGH EW)' : 'ANOMALIES ONLY MODE: OFF', on ? 'warn' : 'info');
    } else if (m === 'whatif') {
      const on = store.get().tool !== 'whatif';
      setTool(on ? 'whatif' : null);
      toggleMode(b, on);
      if (on && isMobile()) setOpen('intel-panel', false);
    } else if (m === 'globe') {
      const on = !store.get().globe;
      setGlobe(on);
      toggleMode(b, on);
      ctx.log(on ? '3D GLOBE PROJECTION ON' : '2D MERCATOR PROJECTION ON');
    } else if (m === 'theme') {
      setTheme(store.get().theme === 'dark' ? 'light' : 'dark');
      ctx.log(`UI THEME -> ${store.get().theme.toUpperCase()}`);
    } else if (modeLayer[m]) {
      const on = !registry.isVisible(modeLayer[m]);
      registry.setLayerVisible(modeLayer[m], on);
      toggleMode(b, on);
    }
  });
  store.subscribe((s, patch) => {
    if (patch.theme) paintTheme(s.theme);
    if (patch.layerStatus || patch.layerVisible) paintHealth(s);
    if (patch.tool !== undefined) toggleMode($('btn-whatif'), s.tool === 'whatif');
  });
  paintTheme(store.get().theme);
  initModeMenu();
  paintHealth(store.get());

  // clock + cursor coordinates
  every('utc-clock', () => ($('utc-clock').textContent = utcClock()), 1000);
  let raf = 0;
  let ll = null;
  ctx.onPointerMove = (lngLat) => {
    ll = lngLat;
    if (!raf) raf = requestAnimationFrame(() => ((raf = 0), ($('coords-display').textContent = fmtCoord(ll.lat, ll.lng))));
  };

  ctx.flyTo = (lon, lat, zoom) => {
    setExpanded(false);
    ctx.map.flyTo({ center: [lon, lat], zoom, speed: 1.2, curve: 1.5 });
    ctx.log(`JUMP -> ${lat.toFixed(1)}, ${lon.toFixed(1)}`);
  };
}
