// Flight label rules (pure, testable): compact altitude text, priority, zoom gating and screen-space
// decluttering. Equivalent of MapLibre's symbol-sort-key + text-allow-overlap:false + symbol-avoid-edges
// for labels drawn by deck.gl.

/** Feet → compact altitude: GND on the ground, FL above the transition band, rounded feet below. */
export function formatAltitude(altNum, ground = false) {
  if (ground) return 'GND';
  const ft = Number(altNum);
  if (!Number.isFinite(ft) || ft <= 0) return '';
  if (ft >= 10000) return `FL${String(Math.round(ft / 100)).padStart(3, '0')}`;
  return `${Math.round(ft / 100) * 100} ft`;
}

// Label colours: AA contrast (≥ 4.5:1) against their own halo, checked in tests/contrast.test.js.
export const AIR_LABEL = {
  dark: { civ: '#e6f1fa', mil: '#ff6b7a', halo: '#050d17' },
  light: { civ: '#0f172a', mil: '#b3122a', halo: '#f8fbff' }
};

export const HIGH_ALT_FT = 25000;

/** Aircraft icon size in px at a zoom (shared by the icon layer and label offsets). */
const lerp = (z, z0, v0, z1, v1) => v0 + ((Math.min(Math.max(z, z0), z1) - z0) / (z1 - z0)) * (v1 - v0);
export const iconPx = (z) => 32 * (z < 6 ? lerp(z, 3, 0.42, 6, 0.58) : lerp(z, 6, 0.58, 10, 0.85));
/** Label text sizes in px: callsign grows with zoom, altitude line fixed; never below 11 px. */
export const labelSizes = (z) => ({ size1: z >= 10 ? 14 : z >= 8 ? 13 : 12, size2: 11 });

/** Higher = placed first. Selected target always wins, then emergencies, military, altitude. */
export function labelPriority(p, selectedId) {
  if (p.trackId === selectedId) return 1e9;
  let k = 0;
  if (p.emergency) k += 1e6;
  if (p.mil === 1) k += 1e5;
  return k + Math.min(p.altNum || 0, 60000);
}

/**
 * Which flights may carry a label at this zoom (before collision).
 * < 6: none (selected only) · 6–8: military, emergencies, high altitude · ≥ 8: all.
 */
export function eligibleAtZoom(p, zoom, selectedId) {
  if (p.trackId === selectedId) return true;
  if (zoom < 6) return false;
  if (zoom < 8) return p.mil === 1 || !!p.emergency || (p.altNum || 0) >= HIGH_ALT_FT;
  return true;
}

/** Approximate box of a 1–2 line monospace label anchored left of `x`, centred on `y`. */
export function labelBox(x, y, line1, line2, { size1, size2, offsetX, charW = 0.62, pad = 3 }) {
  const w = Math.max(line1.length * size1 * charW, line2 ? line2.length * size2 * charW : 0) + pad * 2;
  const h = size1 * 1.2 + (line2 ? size2 * 1.2 : 0) + pad;
  return { x0: x + offsetX - pad, y0: y - h / 2, x1: x + offsetX - pad + w, y1: y + h / 2 };
}

const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Greedy declutter in priority order with a uniform grid (O(n)). `cands` items: { id, x, y, box, prio, pin? }.
 * Pinned items (the selected flight) are always kept. Boxes that leave the viewport or touch an
 * obstacle (floating UI) are dropped.
 * @returns Set of accepted ids
 */
export function declutter(cands, width, height, { cell = 96, margin = 2, obstacles = [] } = {}) {
  const grid = new Map();
  const keep = new Set();
  const cellsOf = (b) => {
    const out = [];
    for (let gx = Math.floor(b.x0 / cell); gx <= Math.floor(b.x1 / cell); gx++) for (let gy = Math.floor(b.y0 / cell); gy <= Math.floor(b.y1 / cell); gy++) out.push(`${gx}:${gy}`);
    return out;
  };
  // UI chrome floating over the map (panels, dock, bars): labels must not hide behind it
  for (const o of obstacles) {
    const b = { x0: Math.max(o.x0, -cell), y0: Math.max(o.y0, -cell), x1: Math.min(o.x1, width + cell), y1: Math.min(o.y1, height + cell) };
    if (b.x1 > b.x0 && b.y1 > b.y0) for (const k of cellsOf(b)) (grid.get(k) || grid.set(k, []).get(k)).push(b);
  }
  const sorted = [...cands].sort((a, b) => b.prio - a.prio);
  for (const c of sorted) {
    const b = c.box;
    const inside = b.x0 >= margin && b.y0 >= margin && b.x1 <= width - margin && b.y1 <= height - margin;
    if (!c.pin && !inside) continue;
    const cells = cellsOf(b);
    if (!c.pin && cells.some((k) => grid.get(k)?.some((o) => overlap(o, b)))) continue;
    for (const k of cells) (grid.get(k) || grid.set(k, []).get(k)).push(b);
    keep.add(c.id);
  }
  return keep;
}
