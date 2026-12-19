// Best-effort token bucket per key (memory of a warm isolate; not a hard guarantee).
const buckets = new Map();

export function clientIp(request) {
  const xf = request.headers.get('x-forwarded-for');
  if (xf) return xf.split(',')[0].trim();
  return request.headers.get('x-real-ip') || 'unknown';
}

/** @returns {{allowed:boolean, retryAfter:number}} */
export function takeToken(key, { capacity = 6, refillPerSec = 1 / 20 } = {}, now = Date.now()) {
  let b = buckets.get(key);
  if (!b) b = { tokens: capacity, ts: now };
  b.tokens = Math.min(capacity, b.tokens + ((now - b.ts) / 1000) * refillPerSec);
  b.ts = now;
  let allowed = false;
  let retryAfter = 0;
  if (b.tokens >= 1) {
    b.tokens -= 1;
    allowed = true;
  } else {
    retryAfter = Math.ceil((1 - b.tokens) / refillPerSec);
  }
  buckets.delete(key);
  buckets.set(key, b);
  if (buckets.size > 2000) buckets.delete(buckets.keys().next().value);
  return { allowed, retryAfter };
}

export function resetBuckets() {
  buckets.clear();
}
