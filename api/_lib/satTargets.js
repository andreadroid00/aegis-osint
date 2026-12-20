// Real swath widths (km). Matching is by NORAD id + sanity check on the TLE name: no fictitious elements.
export const SAT_TARGETS = [
  { id: 25544, name: 'ISS (ZARYA)', key: 'ISS', cat: 'ORBITAL STATION', swathKm: 350, color: '#00ff66' },
  { id: 39634, name: 'SENTINEL-1A', key: 'SENTINEL-1', cat: 'RADAR SAR (ESA)', swathKm: 250, color: '#00f0ff' },
  { id: 62261, name: 'SENTINEL-1C', key: 'SENTINEL-1', cat: 'RADAR SAR (ESA)', swathKm: 250, color: '#00f0ff' },
  { id: 40697, name: 'SENTINEL-2A', key: 'SENTINEL-2', cat: 'OPTICAL RECON (ESA)', swathKm: 290, color: '#38bdf8' },
  { id: 42063, name: 'SENTINEL-2B', key: 'SENTINEL-2', cat: 'OPTICAL RECON (ESA)', swathKm: 290, color: '#38bdf8' },
  { id: 60989, name: 'SENTINEL-2C', key: 'SENTINEL-2', cat: 'OPTICAL RECON (ESA)', swathKm: 290, color: '#38bdf8' },
  { id: 39084, name: 'LANDSAT 8', key: 'LANDSAT', cat: 'EARTH OBS (NASA)', swathKm: 185, color: '#ffb800' },
  { id: 49260, name: 'LANDSAT 9', key: 'LANDSAT', cat: 'EARTH OBS (NASA)', swathKm: 185, color: '#ffb800' },
  { id: 25994, name: 'TERRA', key: 'TERRA', cat: 'THERMAL / MODIS', swathKm: 2330, color: '#ff7b00' },
  { id: 27424, name: 'AQUA', key: 'AQUA', cat: 'THERMAL / MODIS', swathKm: 2330, color: '#ff7b00' },
  { id: 43013, name: 'NOAA 20 (JPSS-1)', key: 'NOAA 20', cat: 'VIIRS / FIRMS', swathKm: 3000, color: '#d946ef' },
  { id: 54234, name: 'NOAA 21 (JPSS-2)', key: 'NOAA 21', cat: 'VIIRS / FIRMS', swathKm: 3000, color: '#d946ef' },
  { id: 37849, name: 'SUOMI NPP', key: 'SUOMI NPP', cat: 'VIIRS / FIRMS', swathKm: 3000, color: '#d946ef' }
];

export function parseTleText(text) {
  const lines = String(text || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out = [];
  for (let i = 0; i < lines.length - 2; i++) {
    if (lines[i + 1].startsWith('1 ') && lines[i + 2].startsWith('2 ')) {
      const id = parseInt(lines[i + 1].slice(2, 7), 10);
      out.push({ id, tleName: lines[i].toUpperCase(), line1: lines[i + 1], line2: lines[i + 2] });
      i += 2;
    }
  }
  return out;
}

export function selectTargets(parsed) {
  const byId = new Map(parsed.map((p) => [p.id, p]));
  const result = [];
  for (const t of SAT_TARGETS) {
    const p = byId.get(t.id);
    if (p && p.tleName.includes(t.key)) result.push({ ...t, line1: p.line1, line2: p.line2 });
  }
  return result;
}
