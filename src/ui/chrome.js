// Topbar mode buttons, drawers, sector jumps, clock, coordinates. All wired via data-attributes (no inline handlers).
import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import * as registry from '../core/layerRegistry.js';
import { setGlobe, setTheme } from '../core/map.js';
import { setTool } from '../layers/whatif.js';
import { satTools } from '../layers/satellites.js';
import { utcClock, fmtCoord } from '../lib/format.js';
import { closeDossier } from './dossier.js';

const $ = id => document.getElementById(id);
const ui = { left: true, right: true, expanded: false, leftBeforeExpand: true };

function setLeft(v) {
  ui.left = v;
  $('sidebar').classList.toggle('hidden-left', !v);
  $('terminal').classList.toggle('hidden-left', !v);
  $('btn-toggle-left').classList.toggle('collapsed', !v);
  $('icon-left').textContent = v ? '▼ HIDE' : '▶ SHOW';
}

function setExpanded(v) {
  ui.expanded = v;
  if (v) {
    $('intel-panel').classList.remove('hidden-right');
    $('right-drawer-bar').classList.remove('collapsed');
    ui.leftBeforeExpand = ui.left;
    setLeft(false);
    $('btn-toggle-left').style.display = 'none';
  } else {
    $('btn-toggle-left').style.display = '';
    if (ui.leftBeforeExpand && innerWidth > 768) setLeft(true);
  }
  $('intel-panel').classList.toggle('expanded-right', v);
  $('right-drawer-bar').classList.toggle('expanded-right', v);
  $('btn-expand-right').textContent = v ? '⤡ REDUCE' : '⤢ EXPAND';
  $('btn-expand-right').classList.toggle('active', v);
}

function setRight(v) {
  ui.right = v;
  $('intel-panel').classList.toggle('hidden-right', !v);
  $('right-drawer-bar').classList.toggle('collapsed', !v);
  $('icon-right').textContent = v ? '▼ HIDE' : '◀ SHOW';
  if (!v && ui.expanded) setExpanded(false), $('intel-panel').classList.add('hidden-right');
}

function toggleMode(btn, on) {
  btn.classList.toggle('active', on);
}

export function initChrome() {
  $('btn-toggle-left').addEventListener('click', () => {
    if (!ui.left && ui.expanded) setExpanded(false);
    setLeft(!ui.left);
  });
  $('right-title').addEventListener('click', () => setRight(!ui.right));
  $('icon-right').addEventListener('click', () => setRight(!ui.right));
  $('btn-expand-right').addEventListener('click', e => {
    e.stopPropagation();
    setExpanded(!ui.expanded);
  });
  $('btn-ai-toggle').addEventListener('click', () => {
    const box = $('ai-intel-box');
    if (box.classList.contains('ai-full')) {
      box.classList.remove('ai-full');
      $('intel-panel').classList.remove('ai-full-mode');
      $('btn-ai-expand').textContent = '⤢ FULL AI';
    }
    $('btn-ai-toggle').textContent = $('ai-intel-body').classList.toggle('collapsed') ? '◀' : '▼';
  });
  $('btn-ai-expand').addEventListener('click', () => {
    $('ai-intel-body').classList.remove('collapsed');
    $('btn-ai-toggle').textContent = '▼';
    const full = $('ai-intel-box').classList.toggle('ai-full');
    $('intel-panel').classList.toggle('ai-full-mode', full);
    $('btn-ai-expand').textContent = full ? '⤡ NEWS + AI' : '⤢ FULL AI';
    $('btn-ai-expand').classList.toggle('active', full);
  });

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (store.get().tool) setTool(null);
    if (ui.expanded) setExpanded(false);
    closeDossier();
  });

  // sector jumps (delegated)
  document.body.addEventListener('click', e => {
    const f = e.target.closest('[data-fly]');
    if (f && f.closest('#sidebar')) {
      const [lon, lat, zoom] = f.dataset.fly.split(',').map(Number);
      ctx.flyTo(lon, lat, zoom);
    }
  });
  $('btn-iss').addEventListener('click', () => {
    const iss = satTools.issCoords();
    if (iss) {
      if (ui.expanded) setExpanded(false);
      ctx.map.flyTo({ center: iss, zoom: 3.5, speed: 1.5 });
      ctx.log('LOCKED ON ISS');
    } else ctx.log('ISS NON DISPONIBILE (TLE ASSENTI)', 'warn');
  });

  // mode buttons
  const modeLayer = { terminator: 'terminator', imagery: 'imagery', terrain: 'terrain' };
  $('topbar').addEventListener('click', e => {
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
    if (ui.expanded) setExpanded(false);
    ctx.map.flyTo({ center: [lon, lat], zoom, speed: 1.5 });
    ctx.log(`JUMP -> ${lat.toFixed(1)}, ${lon.toFixed(1)}`);
  };

  if (innerWidth <= 768) {
    setLeft(false);
    setRight(false);
  }
}
