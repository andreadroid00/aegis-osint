export const MIL_CALLSIGN_PREFIXES = [
  'NATO',
  'RCH',
  'CNV',
  'IAM',
  'MM',
  'BAF',
  'GAF',
  'FAF',
  'RAF',
  'USAF',
  'NAVY',
  'ARMY',
  'PAT',
  'RRR',
  'ASY',
  'FNY',
  'HKY',
  'PLF',
  'SHF',
  'TUAF',
  'FORTE',
  'HOMER',
  'JAKE',
  'LAGR',
  'NCHO',
  'QID'
];

import { formatAltitude } from './labels.js';

export function detectMilitary(a, callsignUpper) {
  if (a.dbFlags && Number(a.dbFlags) & 1) return true;
  if (a.mil === true || Number(a.mil) === 1) return true;
  if (typeof a.desc === 'string' && /(military|air force|navy|army|defense|defence|fighter|tanker|recon)/i.test(a.desc)) return true;
  return MIL_CALLSIGN_PREFIXES.some((p) => callsignUpper.startsWith(p));
}

export const isEmergencySquawk = (s) => s === '7700' || s === '7600' || s === '7500';

export const EMERGENCY_LABEL = {
  7700: 'EMERGENZA GENERALE (7700)',
  7600: 'PERDITA COMUNICAZIONI RADIO (7600)',
  7500: 'INTERFERENZA ILLECITA / HIJACK (7500)'
};

/** Normalise a raw provider record into the flat properties used by the layer. Returns null if unusable. */
export function parseAircraft(a) {
  const lat = Number(a.lat);
  const lon = Number(a.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const hex = String(a.hex || '')
    .trim()
    .toUpperCase();
  const callsign = String(a.flight || a.r || a.hex || 'N/A')
    .trim()
    .toUpperCase();
  const ground = a.alt_baro === 'ground';
  const altNum = ground ? 0 : Number(a.alt_baro) || 0;
  const altText = ground ? 'GND' : a.alt_baro ? `${a.alt_baro} ft` : 'N/A';
  const gs = Number(a.gs) || 0;
  const track = Number(a.track);
  return {
    trackId: hex || `${callsign}_${a.r || ''}`,
    hex,
    baseLat: lat,
    baseLon: lon,
    gsKnots: gs,
    callsign,
    labelText: altText !== 'N/A' ? `${callsign} · ${altText}` : callsign,
    type: String(a.t || 'N/A').toUpperCase(),
    reg: String(a.r || 'N/A').toUpperCase(),
    squawk: String(a.squawk || ''),
    altNum,
    alt: altText,
    vel: gs ? `${Math.round(gs * 1.852)} km/h` : '0 km/h',
    hdgNum: Number.isFinite(track) ? track : 0,
    hdg: Number.isFinite(track) ? `${Math.round(track)}°` : 'N/A',
    mil: detectMilitary(a, callsign) ? 1 : 0,
    emergency: isEmergencySquawk(String(a.squawk || '')),
    altLabel: formatAltitude(altNum, ground)
  };
}

/** Dead-reckoned position `dtSec` after the report (airborne only). */
export function interpolate(p, dtSec) {
  const dt = Math.min(Math.max(dtSec, 0), 12);
  if (!(p.gsKnots > 20 && p.altNum > 0 && dt > 0)) return [p.baseLon, p.baseLat];
  const distNm = p.gsKnots * (dt / 3600);
  const b = (p.hdgNum * Math.PI) / 180;
  const lat = p.baseLat + (distNm / 60) * Math.cos(b);
  const lon = p.baseLon + (distNm / (60 * Math.max(Math.cos((lat * Math.PI) / 180), 0.1))) * Math.sin(b);
  return [lon, lat];
}
