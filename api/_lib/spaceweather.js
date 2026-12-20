// NOAA SWPC -> compact space-weather summary. Pure parsing, tested.
export const kpScale = (kp) => (kp >= 9 ? 5 : kp >= 8 ? 4 : kp >= 7 ? 3 : kp >= 6 ? 2 : kp >= 5 ? 1 : 0); // NOAA G-scale

export function parseKp(rows) {
  const list = (rows || []).filter((r) => r && Number.isFinite(Number(r.Kp))).map((r) => ({ t: Date.parse(`${r.time_tag}Z`), kp: Number(r.Kp) }));
  list.sort((a, b) => a.t - b.t);
  const last = list[list.length - 1];
  return { current: last?.kp ?? null, at: last?.t ?? null, series: list.slice(-24) };
}

export function parseFlare(rows) {
  const r = rows?.[0];
  if (!r) return null;
  return { current: r.current_class || null, max: r.max_class || null, maxAt: r.max_time ? Date.parse(r.max_time.endsWith('Z') ? r.max_time : `${r.max_time}Z`) : null };
}

/** Aurora oval: points with probability >= minProb, thinned to every `step` degrees. Format: [lon(0..359), lat, prob]. */
export function parseAurora(json, { minProb = 10, step = 2 } = {}) {
  const pts = [];
  for (const c of json?.coordinates || []) {
    const [lon, lat, p] = c;
    if (p >= minProb && lon % step === 0 && lat % step === 0) pts.push([lon > 180 ? lon - 360 : lon, lat, p]);
  }
  return { observed: json?.['Observation Time'] || null, forecast: json?.['Forecast Time'] || null, points: pts };
}

/** Impact note on GPS / HF (heuristic mapping from NOAA scales, not a forecast). */
export function impactNote(g, flareClass) {
  const notes = [];
  if (g >= 1) notes.push(g >= 3 ? 'HF alle alte latitudini degradata, possibili errori GNSS' : 'possibili disturbi HF e GNSS alle alte latitudini');
  const x = String(flareClass || '');
  if (/^[MX]/.test(x)) notes.push(`brillamento ${x}: possibili blackout HF sul lato diurno`);
  return notes.length ? notes.join('; ') : 'nessun impatto significativo atteso su GNSS/HF';
}
