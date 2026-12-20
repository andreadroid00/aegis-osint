// Pure helpers for exports: file names, the Markdown briefing document, the map legend.
const pad = (n) => String(n).padStart(2, '0');

/** "aegis-20261220-1403Z.png" (UTC). `tag` is sanitised. */
export function exportFilename(ext, date = new Date(), tag = '') {
  const d = new Date(date);
  const safe = String(tag)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  return `aegis${safe ? `-${safe}` : ''}-${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}Z.${ext}`;
}

const MODES = { recap: 'Recap notizie', infowar: 'Info-war', ask: 'Domanda', area: 'Briefing di area', cascade: 'Scenario WHAT-IF' };

/** Markdown file for an AI briefing: a header with provenance, then the model's text unchanged. */
export function buildBriefingMarkdown({ markdown, mode, model, generatedAt, instant, view }) {
  const iso = (ts) => new Date(ts).toISOString().replace(/\.\d+Z$/, 'Z');
  const lines = ['# AEGIS OSINT — briefing AI', ''];
  lines.push(`- **Tipo:** ${MODES[mode] || 'Briefing'}`);
  if (generatedAt) lines.push(`- **Generato:** ${iso(generatedAt)}`);
  if (model) lines.push(`- **Modello:** ${String(model).slice(0, 60)}`);
  if (instant) lines.push(`- **Esportato:** ${iso(instant)}`);
  if (view) lines.push(`- **Vista:** ${view}`);
  lines.push('', '> Analisi automatica su dati pubblici aggregati: può contenere errori, verificare sempre le fonti originali.', '', '---', '', String(markdown || '').trim(), '');
  return lines.join('\n');
}

/** Visible layers that declare a legend -> [{ title, items:[[color,label]] }]. */
export function legendRows(layers, isVisible) {
  return layers
    .filter((l) => Array.isArray(l.legend) && l.legend.length && isVisible(l.id))
    .map((l) => ({ title: String(l.label || l.id), items: l.legend.filter((x) => Array.isArray(x) && x.length >= 2).map(([c, t]) => [String(c), String(t)]) }));
}
