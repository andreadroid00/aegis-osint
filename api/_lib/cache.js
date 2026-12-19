// Tiny in-memory TTL cache (per warm isolate; best effort). Bounded size.
export function createCache(maxEntries = 100) {
  const map = new Map();
  return {
    get(key, ttlMs) {
      const e = map.get(key);
      if (!e) return undefined;
      if (Date.now() - e.ts > ttlMs) return undefined;
      return e.value;
    },
    getStale(key) {
      return map.get(key)?.value;
    },
    set(key, value) {
      map.delete(key);
      map.set(key, { ts: Date.now(), value });
      while (map.size > maxEntries) map.delete(map.keys().next().value);
    },
    size: () => map.size
  };
}
