// Structured logs: one JSON line per event. Never log IPs, request bodies, headers, keys or user text:
// only the event name, the endpoint and technical fields (provider, status, durations, counts).
export function logEvent(event, fields = {}, level = 'info') {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields });
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

/** Logger bound to an endpoint name (passed to breakers / handlers). */
export const logger =
  (endpoint) =>
  (event, fields = {}, level = 'warn') =>
    logEvent(event, { endpoint, ...fields }, level);
