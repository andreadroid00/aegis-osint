import { ok, fail, isSameOrigin } from './_lib/respond.js';
import { fetchWithTimeout } from './_lib/http.js';
import { createCache } from './_lib/cache.js';
import { clientIp, takeToken } from './_lib/rateLimit.js';
import { loadNews } from './_lib/newsService.js';
import { SYSTEM_INSTRUCTION, buildDigest, pickRecapItems, buildPrompt, validateSim, validateArea } from './_lib/prompts.js';
import { haversineKm } from './_lib/geoMath.js';
import { areaCellKey } from './_lib/airGrid.js';

export const config = { runtime: 'edge' };

// Override with GEMINI_MODELS="a,b" (comma separated, tried in order). Names must be checked against ai.google.dev.
const DEFAULT_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-flash-lite'];
const sharedCache = createCache(8);
const areaCache = createCache(60); // per H3 cell (res 3): one Gemini call per area per 30 min
const SHARED_TTL = 30 * 60_000;
const CDN_SHARED = 's-maxage=1800, stale-while-revalidate=3600';

async function callGemini(apiKey, prompt) {
  const models = (process.env.GEMINI_MODELS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  let lastError = 'AI_UNAVAILABLE';
  for (const model of models.length ? models : DEFAULT_MODELS) {
    try {
      const res = await fetchWithTimeout(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        timeout: 20000,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.25, maxOutputTokens: 1800 }
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        lastError = data?.error?.message || `HTTP_${res.status}`;
        continue;
      }
      const reply = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || '')
        .join('\n')
        .trim();
      if (reply) return { reply, model };
    } catch (e) {
      lastError = e?.message || 'NETWORK_ERROR';
    }
  }
  const err = new Error(lastError);
  err.code = 'GEMINI_QUOTA_OR_MODEL';
  throw err;
}

export default async function handler(request) {
  if (!isSameOrigin(request)) return fail(403, 'FORBIDDEN_ORIGIN');
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return fail(400, 'MISSING_GEMINI_KEY', 'Aggiungi GEMINI_API_KEY nelle Environment Variables di Vercel per attivare il briefing AI.');

  const url = new URL(request.url);
  let mode;
  let question = '';
  let sim = null;
  let area = null;

  if (request.method === 'GET') {
    mode = url.searchParams.get('mode') === 'infowar' ? 'infowar' : 'recap';
  } else if (request.method === 'POST') {
    const text = await request.text();
    if (text.length > 6000) return fail(413, 'PAYLOAD_TOO_LARGE');
    let body;
    try {
      body = JSON.parse(text || '{}');
    } catch {
      return fail(400, 'INVALID_JSON');
    }
    mode = body.mode === 'cascade' ? 'cascade' : body.mode === 'area' ? 'area' : 'ask';
    if (mode === 'area') {
      area = validateArea(body.areaContext);
      if (!area) return fail(400, 'INVALID_AREA_CONTEXT');
    } else if (mode === 'ask') {
      question = String(body.question || '')
        .trim()
        .slice(0, 500);
      if (question.length < 3) return fail(400, 'QUESTION_REQUIRED');
    } else {
      sim = validateSim(body.simContext);
      if (!sim) return fail(400, 'INVALID_SIM_CONTEXT');
    }
  } else {
    return fail(405, 'METHOD_NOT_ALLOWED');
  }

  // Shared (CDN + memory cached) answers cost one Gemini call for all users; per-user modes are rate limited.
  const shared = mode === 'recap' || mode === 'infowar';
  if (shared) {
    const hit = sharedCache.get(mode, SHARED_TTL);
    if (hit) return ok(hit, { source: 'GEMINI_CACHE', cache: CDN_SHARED });
  } else {
    if (mode === 'area') {
      const hitA = areaCache.get(areaCellKey(area.lat, area.lon), SHARED_TTL);
      if (hitA) return ok({ ...hitA, cached: true }, { source: 'GEMINI_CACHE', cache: 'no-store' });
    }
    const rl = takeToken(`${mode}:${clientIp(request)}`, { capacity: 6, refillPerSec: 1 / 20 });
    if (!rl.allowed) return fail(429, 'RATE_LIMITED', 'Troppe richieste AI: riprova tra qualche secondo.', { headers: { 'Retry-After': String(rl.retryAfter) } });
  }

  try {
    let digest = '';
    if (mode === 'area') {
      // Headlines come from the server's own news fetch (geotagged within range), never from the client.
      const { items } = await loadNews();
      const near = items.filter((n) => n.geo && haversineKm(area.lat, area.lon, n.geo.lat, n.geo.lon) <= area.radiusKm + 250).slice(0, 12);
      digest = near.length ? buildDigest(near, 12) : "<untrusted_news>\n(nessuna notizia geotaggata nell'area)\n</untrusted_news>";
    } else if (mode !== 'cascade') {
      // The server fetches news itself: client-supplied items are never trusted.
      const { items } = await loadNews();
      digest = buildDigest(mode === 'recap' ? pickRecapItems(items) : items);
    }
    const { reply, model } = await callGemini(apiKey, buildPrompt(mode, { digest, question, sim, area }));
    const value = { reply, model, mode, generatedAt: Date.now() };
    if (shared) {
      sharedCache.set(mode, value);
      return ok(value, { source: 'GEMINI', cache: CDN_SHARED });
    }
    if (mode === 'area') areaCache.set(areaCellKey(area.lat, area.lon), value);
    return ok(value, { source: 'GEMINI', cache: 'no-store' });
  } catch (e) {
    if (e.code === 'GEMINI_QUOTA_OR_MODEL') return fail(429, 'GEMINI_QUOTA_OR_MODEL', e.message);
    return fail(502, 'AI_UNAVAILABLE', e.message === 'NO_FEEDS' ? 'Notizie non disponibili per il briefing.' : 'Servizio AI non disponibile.');
  }
}
