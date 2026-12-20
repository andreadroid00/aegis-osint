import { NEWS_FEEDS, CRITICAL_RX } from './newsFeeds.js';
import { parseFeed } from './rss.js';
import { dedupeNews } from './dedupe.js';
import { geotag } from './gazetteer.js';
import { hashId } from './hash.js';
import { fetchText } from './http.js';
import { createCache } from './cache.js';
import { guarded, canCall } from './backoff.js';
import { logger } from './log.js';

const cache = createCache(4);
const TTL = 120_000;
// A response never waits for the slowest feed: after DEADLINE_MS we answer with the feeds that are in,
// plus the last good items of the late/failed ones (marked stale). Late feeds still fill feedCache.
export const DEADLINE_MS = 2000;
const FEED_TIMEOUT_MS = 4000;
const feedCache = new Map(); // feed name -> { items, ts } (last good parse)
const log = logger('news');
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
  if (!canCall(`rss:${feed.name}`)) return null; // cooling down after 429/5xx/timeouts
  try {
    const xml = await guarded(
      `rss:${feed.name}`,
      () => fetchText(feed.url, { timeout: FEED_TIMEOUT_MS, headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' } }),
      log
    );
    const items = parseFeed(xml)
      .slice(0, 15)
      .map((r) => normalizeItem(feed, r));
    feedCache.set(feed.name, { items, ts: Date.now() });
    return items;
  } catch {
    return null;
  }
}

/** Resolve each feed by the deadline; a feed that is late or failed falls back to its last good items. */
export async function collectFeeds(feeds, load, deadlineMs = DEADLINE_MS) {
  const late = Symbol('late');
  let timer;
  const deadline = new Promise((r) => (timer = setTimeout(() => r(late), deadlineMs)));
  const results = await Promise.all(feeds.map((f) => Promise.race([load(f), deadline])));
  clearTimeout(timer);
  let fresh = 0;
  let stale = 0;
  const items = results.map((r, i) => {
    if (Array.isArray(r)) {
      fresh++;
      return r;
    }
    const prev = feedCache.get(feeds[i].name);
    if (prev) stale++;
    return prev?.items || [];
  });
  return { items: items.flat(), fresh, stale, late: results.filter((r) => r === late).length };
}

/** Fetch all feeds, normalise, dedupe. Cached in memory (2 min) with stale fallback. */
export async function loadNews() {
  const hit = cache.get('news', TTL);
  if (hit) return hit;
  if (inflight) return inflight;
  inflight = (async () => {
    const r = await collectFeeds(NEWS_FEEDS, loadFeed);
    const items = dedupeNews(r.items.sort((a, b) => b.ts - a.ts)).slice(0, 320);
    if (r.late || r.fresh < NEWS_FEEDS.length) log('feeds_partial', { fresh: r.fresh, stale: r.stale, late: r.late, total: NEWS_FEEDS.length }, 'info');
    if (!items.length) {
      const stale = cache.getStale('news');
      if (stale) return { ...stale, stale: true };
      throw new Error('NO_FEEDS');
    }
    const value = { items, feeds: { ok: r.fresh, stale: r.stale, total: NEWS_FEEDS.length }, fetchedAt: Date.now(), ...(r.fresh === 0 ? { stale: true } : {}) };
    cache.set('news', value);
    return value;
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}
