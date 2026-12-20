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
