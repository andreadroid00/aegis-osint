import { ok, fail } from './_lib/respond.js';
import { loadNews } from './_lib/newsService.js';
import { clientIp, takeToken } from './_lib/rateLimit.js';
import { logger } from './_lib/log.js';

export const config = { runtime: 'edge' };

// Per IP: bursts of 20, then 1 request / 3 s (the client polls every 2 min; the CDN absorbs the rest).
export const NEWS_RATE = { capacity: 20, refillPerSec: 1 / 3 };
const log = logger('news');

export default async function handler(request) {
  const rl = takeToken(`news:${clientIp(request)}`, NEWS_RATE);
  if (!rl.allowed) {
    log('rate_limited', { retryAfter: rl.retryAfter }, 'info');
    return fail(429, 'RATE_LIMITED', 'Troppe richieste: riprova tra poco.', { headers: { 'Retry-After': String(rl.retryAfter) } });
  }
  try {
    const news = await loadNews();
    // a fully stale answer is cached briefly so a recovering upstream shows up quickly
    return ok(news, { source: news.stale ? 'RSS_STALE' : 'RSS', cache: news.stale ? 's-maxage=30' : 's-maxage=120, stale-while-revalidate=600' });
  } catch (e) {
    log('unavailable', { error: String(e?.message || e).slice(0, 60) }, 'error');
    return fail(502, 'NEWS_UNAVAILABLE', 'Nessun feed raggiungibile al momento.', { headers: { 'Retry-After': '30' } });
  }
}
