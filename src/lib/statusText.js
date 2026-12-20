// Turns raw error codes and developer hints in layer status lines into readable Italian.
// Pure: only error/stale lines are rewritten; healthy status text passes through untouched.
const KNOWN = [
  [/ALL_ADSB_PROVIDERS_UNAVAILABLE/g, 'nessun provider ADS-B raggiungibile, riprovo a breve'],
  [/AGGIUNGI WINDY_API_KEY SU VERCEL/g, 'webcam non configurate su questo server'],
  [/MISSING_KEY/g, 'servizio non configurato'],
  [/DATA_BRANCH/g, 'archivio dati non raggiungibile'],
  [/Failed to fetch|NetworkError[^·]*/gi, 'rete non raggiungibile'],
  [/HTTP 5\d\d|\b50[0-4]\b/g, 'servizio momentaneamente non disponibile'],
  [/HTTP 429|\b429\b/g, 'troppe richieste, riprovo a breve']
];

export function humanizeStatus(state, text) {
  if (typeof text !== 'string') return text;
  if (state !== 'error' && state !== 'stale') return text.replace(/\bDATA_BRANCH\b/g, 'archivio dati'); // source label on healthy lines
  let out = text;
  for (const [re, to] of KNOWN) out = out.replace(re, to);
  // any remaining UPPER_SNAKE_CASE token becomes plain lowercase words
  out = out.replace(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g, (m) => m.toLowerCase().replace(/_/g, ' '));
  return out;
}
