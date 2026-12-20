// Tiny inline-SVG sparkline. Only numbers and a validated colour reach the markup, so the result is safe to inject.
const COLOR_RX = /^(#[0-9a-f]{3,8}|var\(--[a-z-]+\))$/i;

/** @returns {string} svg markup, or '' when there are fewer than 2 finite points */
export function sparkline(values, { color = 'var(--accent)', width = 300, height = 44, pad = 3 } = {}) {
  const v = (values || []).filter(Number.isFinite);
  if (v.length < 2) return '';
  const c = COLOR_RX.test(color) ? color : 'var(--accent)';
  const min = Math.min(...v);
  const max = Math.max(...v);
  const span = max - min || 1;
  const x = (i) => pad + (i / (v.length - 1)) * (width - pad * 2);
  const y = (n) => height - pad - ((n - min) / span) * (height - pad * 2);
  const pts = v.map((n, i) => `${x(i).toFixed(1)},${y(n).toFixed(1)}`);
  const area = `${pad},${height - pad} ${pts.join(' ')} ${(width - pad).toFixed(1)},${height - pad}`;
  const last = pts[pts.length - 1].split(',');
  return (
    `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" role="img" aria-hidden="true">` +
    `<polygon points="${area}" fill="${c}" opacity="0.14"/>` +
    `<polyline points="${pts.join(' ')}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>` +
    `<circle cx="${last[0]}" cy="${last[1]}" r="2.6" fill="${c}"/></svg>`
  );
}
