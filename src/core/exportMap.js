// PNG export: the map (WebGL + deck.gl share one canvas) at up to 2x pixel ratio, with legend, timestamp and attribution.
import { ctx } from './ctx.js';
import { store } from './store.js';
import * as registry from './layerRegistry.js';
import { exportFilename, legendRows } from '../lib/exportDoc.js';
import { formatInstant } from '../lib/timeline.js';
import { fmtCoord } from '../lib/format.js';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
const nextRender = (map) =>
  new Promise((res) => {
    map.once('render', res);
    map.triggerRepaint();
  });
const settle = (map) =>
  new Promise((res) => {
    const t = setTimeout(res, 2500); // idle may never come while tiles keep loading: take what is there
    map.once('idle', () => (clearTimeout(t), res()));
    map.triggerRepaint();
  });

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function drawOverlay(g, w, h, k, info) {
  const mono = "'JetBrains Mono', ui-monospace, monospace";
  const pad = 14 * k;
  const bg = css('--surface-solid') || '#0d1726';
  const text = css('--text') || '#e6f1fa';
  const dim = css('--text-dim') || '#8ea5b8';
  const accent = css('--accent') || '#00e5ff';
  const warn = css('--warn') || '#ffb020';
  const box = (x, y, bw, bh) => {
    g.fillStyle = bg;
    g.globalAlpha = 0.86;
    g.fillRect(x, y, bw, bh);
    g.globalAlpha = 1;
    g.strokeStyle = css('--line-strong') || dim;
    g.lineWidth = k;
    g.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);
  };
  // header: brand, instant, view
  g.font = `700 ${14 * k}px ${mono}`;
  const head = `AEGIS OSINT v5 · ${info.mode}`;
  const sub = `${info.instant} · ${info.view}`;
  g.font = `700 ${14 * k}px ${mono}`;
  const hw = Math.max(g.measureText(head).width, ((g.font = `${11 * k}px ${mono}`), g.measureText(sub).width)) + pad * 2;
  box(pad, pad, hw, 46 * k);
  g.textBaseline = 'top';
  g.font = `700 ${14 * k}px ${mono}`;
  g.fillStyle = info.replay ? warn : accent;
  g.fillText(head, pad * 2, pad + 8 * k);
  g.font = `${11 * k}px ${mono}`;
  g.fillStyle = text;
  g.fillText(sub, pad * 2, pad + 27 * k);
  // legend
  const rows = info.legend;
  if (rows.length) {
    const lh = 15 * k;
    const lines = rows.reduce((n, r) => n + 1 + r.items.length, 0);
    const maxW = Math.min(w * 0.5, 320 * k);
    const lw = maxW;
    const lhgt = lines * lh + pad;
    const y0 = h - pad * 2 - 14 * k - lhgt;
    if (y0 > 70 * k) {
      box(pad, y0, lw, lhgt);
      let y = y0 + pad / 2;
      for (const r of rows) {
        g.font = `700 ${10.5 * k}px ${mono}`;
        g.fillStyle = dim;
        g.fillText(r.title.slice(0, 34), pad * 1.6, y);
        y += lh;
        g.font = `${10.5 * k}px ${mono}`;
        for (const [c, t] of r.items) {
          g.fillStyle = c;
          g.fillRect(pad * 1.6, y + 2 * k, 9 * k, 9 * k);
          g.fillStyle = text;
          g.fillText(t.slice(0, 36), pad * 1.6 + 15 * k, y);
          y += lh;
        }
      }
    }
  }
  // attribution (required by the basemap licences)
  g.font = `${10 * k}px ${mono}`;
  const attr = '© OpenStreetMap contributors · OpenFreeMap · dati: USGS, NASA FIRMS, GPSJam, NOAA, IODA';
  const aw = g.measureText(attr).width + pad;
  box(w - aw - pad, h - pad - 18 * k, aw, 18 * k);
  g.fillStyle = dim;
  g.fillText(attr, w - aw - pad + pad / 2, h - pad - 18 * k + 4 * k);
}

/** @returns {Promise<string|null>} the file name, or null on failure */
export async function exportMapPng() {
  const map = ctx.map;
  if (!map) return null;
  const prevRatio = map.getPixelRatio?.() ?? 1;
  const hi = Math.max(2, prevRatio);
  try {
    ctx.toast?.('Esportazione in corso…');
    if (map.setPixelRatio && hi !== prevRatio) {
      map.setPixelRatio(hi);
      await settle(map);
    }
    await nextRender(map);
    const src = map.getCanvas(); // must be read in the same task as the render that drew it (no preserveDrawingBuffer)
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const g = out.getContext('2d');
    g.fillStyle = css('--bg') || '#04070d';
    g.fillRect(0, 0, out.width, out.height);
    g.drawImage(src, 0, 0);
    const t = store.get().timeline?.t;
    const c = map.getCenter();
    drawOverlay(g, out.width, out.height, out.width / map.getContainer().clientWidth, {
      mode: t != null ? 'ARCHIVIO' : 'LIVE',
      replay: t != null,
      instant: t != null ? formatInstant(t) : `${formatInstant(Date.now())} (acquisito ora)`,
      view: `${fmtCoord(c.lat, c.lng)} · Z${map.getZoom().toFixed(1)}`,
      legend: legendRows(registry.all(), registry.isVisible)
    });
    const blob = await new Promise((res) => out.toBlob(res, 'image/png'));
    if (!blob) throw new Error('canvas vuoto');
    const name = exportFilename('png', Date.now(), t != null ? 'archivio' : '');
    download(blob, name);
    ctx.log(`PNG ESPORTATO: ${name} (${out.width}×${out.height})`);
    ctx.toast?.(`Immagine salvata: ${name}`);
    return name;
  } catch (e) {
    ctx.log(`ESPORTAZIONE PNG FALLITA: ${e.message}`, 'warn');
    ctx.toast?.('Esportazione non riuscita');
    return null;
  } finally {
    if (map.setPixelRatio && map.getPixelRatio?.() !== prevRatio) map.setPixelRatio(prevRatio);
  }
}
