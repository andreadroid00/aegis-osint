export function formatRelativeTime(ts, now = Date.now()) {
  if (!ts || Number.isNaN(ts)) return 'LIVE';
  const diffMin = Math.max(0, Math.floor((now - ts) / 60000));
  if (diffMin < 1) return 'ORA';
  if (diffMin < 60) return `${diffMin}m fa`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h fa`;
  return new Date(ts).toISOString().slice(11, 16) + ' UTC';
}

export const utcClock = (d = new Date()) => d.toISOString().slice(11, 19) + ' Z';
export const hhmm = (d) => new Date(d).toISOString().slice(11, 16) + 'Z';
export const fmtCoord = (lat, lon) => `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;

/** Age of data for status lines: "40 S", "12 MIN", "3 H", "2 G". Null/invalid → null. */
export function ageLabel(ms) {
  if (!Number.isFinite(ms) || ms < 0) return null;
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s} S`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} MIN`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h} H`;
  return `${Math.floor(h / 24)} G`;
}

/** "DATI VECCHI · 12 MIN FA · <reason>" (age omitted when unknown). */
export const staleText = (lastOkAt, reason, now = Date.now()) =>
  ['DATI VECCHI', lastOkAt ? `${ageLabel(now - lastOkAt) ?? '?'} FA` : null, reason || null].filter(Boolean).join(' · ');
