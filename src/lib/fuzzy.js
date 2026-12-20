// Tiny accent/case-insensitive matcher for the command palette. Lower score = better; null = no match.
export const norm = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function matchScore(query, text) {
  const q = norm(query).trim();
  if (!q) return 0;
  const t = norm(text);
  if (t === q) return 0;
  if (t.startsWith(q)) return 1;
  const i = t.indexOf(q);
  if (i >= 0) return 2 + i / 100;
  const tokens = q.split(/\s+/);
  if (tokens.length > 1 && tokens.every((tok) => t.includes(tok))) return 4;
  return null;
}
