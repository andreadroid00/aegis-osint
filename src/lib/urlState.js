// Shareable view <-> `?v=` parameter. Pure and strict: everything read from a URL is untrusted input.
// Wire format: base64url(JSON { c:[lon,lat,zoom,bearing,pitch], l:[visible layer ids], g:0|1, s:{i,c}, t:epochMs }).
const ID = /^[a-z0-9_-]{1,32}$/;
const TARGET_ID = /^[\w.:,-]{1,64}$/;
const MAX_LEN = 2000;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const num = (v, lo, hi, d) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? clamp(Number(v), lo, hi) : d);
const r = (n, k) => Number(n.toFixed(k));

const b64 = (s) =>
  btoa(unescape(encodeURIComponent(s)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** @param v { center:[lon,lat], zoom, bearing, pitch, layers:string[], globe:boolean, target?:{id, coords}, t?:number|null } */
export function encodeView(v) {
  const o = {
    c: [r(v.center[0], 4), r(v.center[1], 4), r(v.zoom, 2), r(v.bearing || 0, 1), r(v.pitch || 0, 1)],
    l: (v.layers || []).filter((x) => ID.test(x)),
    g: v.globe ? 1 : 0
  };
  if (v.target && TARGET_ID.test(String(v.target.id)) && Array.isArray(v.target.coords)) o.s = { i: String(v.target.id), c: [r(v.target.coords[0], 4), r(v.target.coords[1], 4)] };
  if (Number.isFinite(v.t)) o.t = Math.round(v.t);
  return b64(JSON.stringify(o));
}

/** @returns the validated view, or null for anything malformed. Never throws. */
export function decodeView(str, { now = Date.now() } = {}) {
  if (typeof str !== 'string' || !str || str.length > MAX_LEN || !/^[A-Za-z0-9_-]+$/.test(str)) return null;
  let o;
  try {
    o = JSON.parse(unb64(str));
  } catch {
    return null;
  }
  if (!o || typeof o !== 'object' || !Array.isArray(o.c) || o.c.length < 2) return null;
  const lon = num(o.c[0], -180, 180, NaN);
  const lat = num(o.c[1], -85, 85, NaN);
  if (Number.isNaN(lon) || Number.isNaN(lat)) return null;
  const out = {
    center: [lon, lat],
    zoom: num(o.c[2], 0, 22, 3),
    bearing: num(o.c[3], -360, 360, 0),
    pitch: num(o.c[4], 0, 85, 0),
    globe: o.g === 0 || o.g === false ? false : true,
    layers: Array.isArray(o.l) ? [...new Set(o.l.filter((x) => typeof x === 'string' && ID.test(x)))].slice(0, 40) : null,
    target: null,
    t: null
  };
  if (o.s && typeof o.s === 'object' && TARGET_ID.test(String(o.s.i)) && Array.isArray(o.s.c)) {
    const tl = num(o.s.c[0], -180, 180, NaN);
    const tt = num(o.s.c[1], -85, 85, NaN);
    if (!Number.isNaN(tl) && !Number.isNaN(tt)) out.target = { id: String(o.s.i), coords: [tl, tt] };
  }
  if (Number.isFinite(o.t) && o.t <= now && o.t >= now - 73 * 3600_000) out.t = Math.round(o.t); // only inside the 72 h window
  return out;
}

export const viewFromLocation = (loc) => decodeView(new URLSearchParams(loc.search).get('v'));

export function viewUrl(loc, view) {
  const u = new URL(loc.href);
  u.hash = '';
  u.searchParams.delete('nointro');
  u.searchParams.set('v', encodeView(view));
  return u.toString();
}
