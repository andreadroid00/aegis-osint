import { NEWS_FEEDS, CRITICAL_RX } from './newsFeeds.js';
import { parseFeed } from './rss.js';
import { dedupeNews } from './dedupe.js';
import { geotag } from './gazetteer.js';
import { hashId } from './hash.js';
import { fetchText } from './http.js';
import { createCache } from './cache.js';

const cache = createCache(4);
const TTL = 120_000;
let inflight = null;

export function normalizeItem(feed, raw, now = Date.now()) {
  const combined = `${raw.title} ${raw.desc}`;
  const ts = raw.ts && raw.ts <= now + 3600_000 ? raw.ts : now;
  return {
    id: hashId(`${raw.link}|${raw.title}`),
    category: feed.cat,
    src: feed.name,
    title: raw.title.slice(0, 300),
    desc: raw.desc.slice(0, 400),
    link: raw.link,
    imgUrl: raw.imgUrl || null,
    ts,
    critical: CRITICAL_RX.test(combined),
    geo: geotag(combined)
  };
}

async function loadFeed(feed) {
  try {
    const xml = await fetchText(feed.url, { timeout: 5000, headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } });
    return parseFeed(xml).slice(0, 15).map(r => normalizeItem(feed, r));
  } catch {
    return null;
  }
}

/** Fetch all feeds, normalise, dedupe. Cached in memory (2 min) with stale fallback. */
export async function loadNews() {
  const hit = cache.get('news', TTL);
  if (hit) return hit;
  if (inflight) return inflight;
  inflight = (async () => {
    const results = await Promise.all(NEWS_FEEDS.map(loadFeed));
    const okFeeds = results.filter(Boolean).length;
    const items = dedupeNews(results.flat().filter(Boolean).sort((a, b) => b.ts - a.ts)).slice(0, 320);
    if (!items.length) {
      const stale = cache.getStale('news');
      if (stale) return { ...stale, stale: true };
      throw new Error('NO_FEEDS');
    }
    const value = { items, feeds: { ok: okFeeds, total: NEWS_FEEDS.length }, fetchedAt: Date.now() };
    cache.set('news', value);
    return value;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}
