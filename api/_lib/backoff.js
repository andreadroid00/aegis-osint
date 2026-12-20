// Per-provider circuit breaker with exponential cooldown (per warm isolate; best effort).
// 429, 5xx, timeouts and network errors put a provider in cooldown: 5 s, 10 s, 20 s … capped at 10 min
// (429 starts at 30 s, or Retry-After when the provider sends it). Other 4xx are not the provider's fault.
// While a provider is cooling down it is skipped, so one failing upstream is not retried on every request.
import { HttpError } from './http.js';

const state = new Map(); // name -> { fails, until }
export const BACKOFF = { baseMs: 5000, rateLimitedMs: 30_000, maxMs: 10 * 60_000 };

export function isRetryable(err) {
  if (err instanceof HttpError) return err.status === 429 || err.status >= 500;
  return true; // AbortError (timeout), TypeError (network), parse errors of a broken upstream
}

export function cooldownMs(fails, err) {
  const retryAfter = Number(err?.retryAfter);
  if (err instanceof HttpError && err.status === 429) {
    if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(retryAfter * 1000, BACKOFF.maxMs);
    return Math.min(BACKOFF.rateLimitedMs * 2 ** (fails - 1), BACKOFF.maxMs);
  }
  return Math.min(BACKOFF.baseMs * 2 ** (fails - 1), BACKOFF.maxMs);
}

export function canCall(name, now = Date.now()) {
  return (state.get(name)?.until || 0) <= now;
}

export function onSuccess(name) {
  state.delete(name);
}

/** @returns ms of cooldown applied (0 if the error does not count) */
export function onFailure(name, err, now = Date.now()) {
  if (!isRetryable(err)) return 0;
  const s = state.get(name) || { fails: 0, until: 0 };
  s.fails++;
  const ms = cooldownMs(s.fails, err);
  s.until = now + ms;
  state.set(name, s);
  return ms;
}

export const breakerState = (name) => ({ ...(state.get(name) || { fails: 0, until: 0 }) });
export const resetBreakers = () => state.clear();

/**
 * Call `fn` through the breaker of `name`. Throws BREAKER_OPEN without calling when cooling down.
 * Failures are logged as one JSON line (no request data).
 */
export async function guarded(name, fn, log) {
  if (!canCall(name)) {
    const e = new Error('BREAKER_OPEN');
    e.breaker = true;
    throw e;
  }
  try {
    const v = await fn();
    onSuccess(name);
    return v;
  } catch (e) {
    const ms = onFailure(name, e);
    log?.('upstream_error', { provider: name, status: e?.status ?? null, error: e?.name === 'AbortError' ? 'timeout' : String(e?.message || e).slice(0, 80), cooldownMs: ms });
    throw e;
  }
}
