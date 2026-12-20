// Top bar modes, sector jumps, status bar (clock, cursor, fps), performance mode, intel panel expand, AI box toggles.
import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import * as registry from '../core/layerRegistry.js';
import { setGlobe, setTheme } from '../core/map.js';
import { setTool } from '../layers/whatif.js';
import { satTools } from '../layers/satellites.js';
import { utcClock, fmtCoord } from '../lib/format.js';
import { closeDossier } from './dossier.js';
import { resetLayout, setOpen, isMobile } from './panels.js';

const $ = id => document.getElementById(id);
const toggleMode = (btn, on) => btn.classList.toggle('active', on);

function setExpanded(v) {
  $('intel-panel').classList.toggle('expanded-right', v);
  $('btn-expand-right').textContent = v ? '⤡' : '⤢';
  $('btn-expand-right').classList.toggle('active', v);
  if (v) $('intel-panel').style.cssText = '';
}

export function setPerf(on) {
  store.set({ perf: on });
  document.body.classList.toggle('perf', on);
  for (const id of ['btn-perf', 'btn-perf2']) {
    $(id)?.setAttribute('aria-pressed', String(on));
    $(id)?.classList.toggle('on', on);
  }
  try {
    localStorage.setItem('aegis_perf', on ? '1' : '0');
  } catch {
    /* private mode */
  }
}

function initFps() {
  if (!/[?&]debug\b/.test(location.search) && !import.meta.env.DEV) return;
  const el = $('fps-display');
  el.hidden = false;
  let frames = 0;
  let t0 = performance.now();
  const win = [];
  const loop = t => {
    frames++;
    if (t - t0 >= 1000) {
      const fps = Math.round((frames * 1000) / (t - t0));
      win.push(fps);
      if (win.length > 30) win.shift();
      const avg = Math.round(win.reduce((a, b) => a + b, 0) / win.length);
      const min = Math.min(...win);
      el.textContent = `${fps} fps · media ${avg} · min ${min}`;
      el.title = 'Ultimi 30 s';
      ctx.fps = fps;
      ctx.fpsSummary = `FPS media ${avg} min ${min} (30 s)`;
      frames = 0;
      t0 = t;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export function initChrome() {
  setPerf(localStorage.getItem('aegis_perf') === '1');
  $('btn-perf').addEventListener('click', () => setPerf(!store.get().perf));
  $('btn-perf2').addEventListener('click', () => setPerf(!store.get().perf));
  initFps();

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

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (store.get().tool === 'whatif') setTool(null);
    if ($('intel-panel').classList.contains('expanded-right')) setExpanded(false);
    closeDossier();
  });

  // sector jumps (delegated, only inside the layers panel)
  $('sidebar').addEventListener('click', e => {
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
  $('map-modes').addEventListener('click', e => {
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
    if (patch.theme) {
      $('btn-theme').textContent = s.theme === 'dark' ? 'LIGHT' : 'DARK';
      $('btn-theme').classList.toggle('active', s.theme === 'light');
    }
    if (patch.tool !== undefined) toggleMode($('btn-whatif'), s.tool === 'whatif');
  });
  $('btn-theme').textContent = store.get().theme === 'dark' ? 'LIGHT' : 'DARK';

  // clock + cursor coordinates
  setInterval(() => !document.hidden && ($('utc-clock').textContent = utcClock()), 1000);
  let raf = 0;
  let ll = null;
  ctx.onPointerMove = lngLat => {
    ll = lngLat;
    if (!raf) raf = requestAnimationFrame(() => ((raf = 0), ($('coords-display').textContent = fmtCoord(ll.lat, ll.lng))));
  };

  ctx.flyTo = (lon, lat, zoom) => {
    setExpanded(false);
    ctx.map.flyTo({ center: [lon, lat], zoom, speed: 1.2, curve: 1.5 });
    ctx.log(`JUMP -> ${lat.toFixed(1)}, ${lon.toFixed(1)}`);
  };
}
