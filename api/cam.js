import { ok, fail, clampNum } from './_lib/respond.js';
import { fetchJson } from './_lib/http.js';
import { guarded } from './_lib/backoff.js';
import { logger } from './_lib/log.js';

const log = logger('cam');

export const config = { runtime: 'edge' };

const isHttps = (u) => typeof u === 'string' && /^https:\/\//i.test(u) && u.length < 600;

export default async function handler(request) {
  const apiKey = process.env.WINDY_API_KEY;
  if (!apiKey) return fail(200, 'MISSING_KEY', 'Aggiungi WINDY_API_KEY su Vercel per attivare le webcam.');

  const sp = new URL(request.url).searchParams;
  const lat = clampNum(sp.get('lat'), -90, 90, 38.5).toFixed(3);
  const lon = clampNum(sp.get('lon'), -180, 180, 14.5).toFixed(3);
  const radius = Math.round(clampNum(sp.get('radius'), 10, 250, 200));

  try {
    const data = await guarded(
      'windy',
      () =>
        fetchJson(`https://api.windy.com/webcams/api/v3/webcams?nearby=${lat},${lon},${radius}&limit=50&include=location,images,player`, {
          timeout: 6000,
          headers: { 'x-windy-api-key': apiKey }
        }),
      log
    );
    const webcams = (data.webcams || [])
      .filter((w) => w.status === 'active' && w.location)
      .map((w) => {
        const p = w.player || {};
        const live = typeof p.live === 'string' ? p.live : p.live?.embed;
        const day = typeof p.day === 'string' ? p.day : p.day?.embed;
        const img = w.images?.current?.preview || w.images?.daylight?.preview;
        return {
          id: String(w.webcamId),
          title: String(w.title || 'LIVE WEBCAM').slice(0, 120),
          city: String(w.location.city || '').slice(0, 80),
          country: String(w.location.country || '').slice(0, 80),
          lat: Number(w.location.latitude),
          lon: Number(w.location.longitude),
          img: isHttps(img) ? img : null,
          live: isHttps(live) ? live : null,
          day: isHttps(day) ? day : null
        };
      })
      .filter((w) => Number.isFinite(w.lat) && Number.isFinite(w.lon));
    return ok({ webcams }, { source: 'WINDY', cache: 's-maxage=60, stale-while-revalidate=120' });
  } catch (e) {
    return fail(502, 'CAM_UNAVAILABLE', `Windy non raggiungibile (${e.status || 'network'}).`);
  }
}
