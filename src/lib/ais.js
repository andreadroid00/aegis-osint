export function isMilShip(type, kind) {
  const t = Number(type) || 0;
  return t === 35 || t === 51 || t === 55 || kind === 'sar';
}

export function decodeShipInfo(code, kind) {
  if (kind === 'sar') return { label: 'SEARCH & RESCUE', color: '#ff2a4b', mil: true };
  if (kind === 'aton') return { label: 'NAV AID / BUOY', color: '#94a3b8', mil: false };
  if (kind === 'base') return { label: 'BASE STATION', color: '#94a3b8', mil: false };
  const n = Number(code) || 0;
  if (n === 35) return { label: 'MILITARY OPS', color: '#ff2a4b', mil: true };
  if (n === 51) return { label: 'SEARCH & RESCUE', color: '#ff2a4b', mil: true };
  if (n === 55) return { label: 'LAW ENFORCEMENT', color: '#ff2a4b', mil: true };
  if (n >= 80 && n <= 89) return { label: 'TANKER', color: '#ff7b00', mil: false };
  if (n >= 70 && n <= 79) return { label: 'CARGO', color: '#00ff66', mil: false };
  if (n >= 60 && n <= 69) return { label: 'PASSENGER', color: '#38bdf8', mil: false };
  if (n >= 40 && n <= 49) return { label: 'HIGH SPEED CRAFT', color: '#38bdf8', mil: false };
  if (n === 30) return { label: 'FISHING', color: '#c084fc', mil: false };
  if (n === 36) return { label: 'SAILING', color: '#f472b6', mil: false };
  if (n === 37) return { label: 'PLEASURE / YACHT', color: '#f472b6', mil: false };
  if ((n >= 31 && n <= 34) || (n >= 50 && n <= 59)) return { label: 'TUG / SERVICE', color: '#facc15', mil: false };
  if (n >= 90 && n <= 99) return { label: `OTHER (${n})`, color: '#94a3b8', mil: false };
  return { label: n ? `TYPE ${n}` : 'UNKNOWN / UNSPECIFIED', color: '#94a3b8', mil: false };
}

export function shipNavStatus(sog) {
  if (sog == null || Number.isNaN(Number(sog)) || Number(sog) >= 102) return 'UNKNOWN';
  const v = Number(sog);
  if (v < 0.6) return 'AT ANCHOR / MOORED';
  if (v < 6) return 'SLOW MANEUVER';
  if (v < 14) return 'UNDERWAY / CRUISE';
  return 'HIGH SPEED TRANSIT';
}

export const validCourse = v => (v != null && Number.isFinite(Number(v)) && Number(v) < 360 ? Number(v) : null);
