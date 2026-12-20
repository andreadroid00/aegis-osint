const STOP = new Set(['the', 'a', 'an', 'of', 'to', 'in', 'on', 'for', 'and', 'il', 'la', 'lo', 'le', 'di', 'e', 'un', 'una', 'che', 'per', 'con', 'su', 'live', 'video']);

export function normalizeTitle(t) {
  return String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokens(t) {
  return new Set(
    normalizeTitle(t)
      .split(' ')
      .filter((w) => w.length > 2 && !STOP.has(w))
  );
}

export function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Keeps the first occurrence (input should be sorted newest first). Same normalized title or Jaccard >= threshold = duplicate. */
export function dedupeNews(items, threshold = 0.7) {
  const seen = new Set();
  const kept = [];
  const keptTokens = [];
  for (const item of items) {
    const key = normalizeTitle(item.title);
    if (!key || seen.has(key)) continue;
    const tk = tokens(item.title);
    if (tk.size >= 4 && keptTokens.some((o) => jaccard(tk, o) >= threshold)) continue;
    seen.add(key);
    kept.push(item);
    keptTokens.push(tk);
  }
  return kept;
}
