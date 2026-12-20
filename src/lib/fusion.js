// Fusion engine (pure): turns heterogeneous point signals into explainable alerts on an H3 grid.
import { latLngToCell, gridDisk, cellToLatLng } from 'h3-js';
import { FUSION, severityOf } from '../core/fusionConfig.js';

/**
 * @typedef {{id:string,type:string,lat:number,lon:number,intensity:number,label:string,ts?:number,url?:string}} Signal
 * `intensity` is already normalised to 0..1 by the collector (see core/signals.js).
 */

export const groupOfType = (type, cfg = FUSION) => Object.entries(cfg.groups).find(([, g]) => g.types.includes(type))?.[0] || null;

function recency(ts, now, cfg, win = cfg.windowHours) {
  if (!ts) return 1;
  const age = (now - ts) / 3600_000;
  if (age > win) return 0;
  return 1 - (1 - cfg.minRecency) * Math.max(0, age / win);
}

/** Score the signals that fall in one candidate cell neighbourhood. Returns { score, parts, groups }. */
export function scoreSignals(signals, now, cfg = FUSION) {
  const byGroup = new Map();
  for (const s of signals) {
    const g = groupOfType(s.type, cfg);
    if (!g) continue;
    const w = s.intensity * recency(s.ts, now, cfg, cfg.groups[g].windowHours);
    if (w <= 0) continue;
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push({ ...s, w });
  }
  const parts = [];
  let sum = 0;
  for (const [g, list] of byGroup) {
    list.sort((a, b) => b.w - a.w);
    const extras = Math.min(list.length - 1, cfg.repeatMax);
    const points = cfg.groups[g].weight * Math.min(1, list[0].w) * (1 + cfg.repeatBonus * extras);
    sum += points;
    parts.push({ group: g, label: cfg.groups[g].label, points: Math.round(points * 10) / 10, count: list.length, top: list[0] });
  }
  parts.sort((a, b) => b.points - a.points);
  const n = parts.length;
  const synergy = cfg.synergy[Math.min(n, 6)] || 0;
  const score = Math.max(0, Math.min(100, Math.round(sum + synergy)));
  return { score, parts, groups: n, synergy };
}

/**
 * @param {Signal[]} signals
 * @returns alerts sorted by score desc: { id, cell, lat, lon, score, severity, groups, synergy, parts[], signals[], explain }
 */
export function computeFusion(signals, now = Date.now(), cfg = FUSION) {
  const res = cfg.h3Resolution;
  const cellOf = new Map(); // signal -> cell
  const byCell = new Map(); // cell -> Signal[]
  for (const s of signals) {
    if (!Number.isFinite(s.lat) || !Number.isFinite(s.lon) || Math.abs(s.lat) > 90) continue;
    const c = latLngToCell(s.lat, s.lon, res);
    cellOf.set(s, c);
    if (!byCell.has(c)) byCell.set(c, []);
    byCell.get(c).push(s);
  }
  const candidates = [];
  const seen = new Set();
  for (const c of byCell.keys()) {
    for (const k of gridDisk(c, cfg.mergeRings)) seen.add(k); // candidate centres = occupied cells and their neighbours
  }
  for (const centre of seen) {
    const near = [];
    for (const k of gridDisk(centre, cfg.mergeRings)) if (byCell.has(k)) near.push(...byCell.get(k));
    if (!near.length) continue;
    const r = scoreSignals(near, now, cfg);
    if (r.groups < cfg.minGroups) continue;
    candidates.push({ centre, near, ...r });
  }
  candidates.sort((a, b) => b.score - a.score || b.near.length - a.near.length || (a.centre < b.centre ? -1 : 1));
  const taken = new Set();
  const alerts = [];
  for (const cand of candidates) {
    if (taken.has(cand.centre)) continue;
    for (const k of gridDisk(cand.centre, cfg.suppressRings)) taken.add(k);
    // Centre the alert on the weighted centroid of its signals rather than on the H3 cell centre.
    let wl = 0;
    let wo = 0;
    let wt = 0;
    for (const s of cand.near) {
      wl += s.lat * (s.intensity || 0.1);
      wo += s.lon * (s.intensity || 0.1);
      wt += s.intensity || 0.1;
    }
    const [clat, clon] = cellToLatLng(cand.centre);
    const lat = wt ? wl / wt : clat;
    const lon = wt ? wo / wt : clon;
    alerts.push({
      id: `fusion-${cand.centre}`,
      cell: cand.centre,
      lat,
      lon,
      score: cand.score,
      severity: severityOf(cand.score, cfg),
      groups: cand.groups,
      synergy: cand.synergy,
      parts: cand.parts,
      signals: cand.near,
      explain: explainAlert(cand, cfg)
    });
    if (alerts.length >= cfg.maxAlerts) break;
  }
  return alerts;
}

export function explainAlert(c, cfg = FUSION) {
  const lines = c.parts.map((p) => `${p.label}: +${p.points.toFixed(1)} pt (${p.count} ${p.count === 1 ? 'segnale' : 'segnali'}; il più forte: ${p.top.label})`);
  if (c.synergy) lines.push(`Convergenza di ${c.groups} fonti indipendenti: +${c.synergy} pt`);
  lines.push(`Punteggio ${c.score}/100 (soglia: almeno ${cfg.minGroups} fonti indipendenti entro ~${Math.round(70 * (2 * cfg.mergeRings + 1))} km, ultime ${cfg.windowHours} h)`);
  return lines;
}
