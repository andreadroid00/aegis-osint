// Fusion Alerts layer: runs the engine over live signals, draws pulsing rings + arcs, and publishes alerts in the store.
import { every } from '../core/scheduler.js';
import { store, setLayerStatus, setStats } from '../core/store.js';
import { registerDeck, setDeckVisible, requestDeck } from '../core/deck.js';
import { registerInteractive } from '../core/events.js';
import { openDossier } from '../ui/dossier.js';
import { html, safeUrl } from '../lib/escape.js';
import { fmtCoord } from '../lib/format.js';
import { lazyViz } from './deckLazy.js';
import { areaBriefing } from '../ui/areaBriefing.js';
import { askAi } from '../ui/targetActions.js';

let inited = false;
let timer = 0;
let alerts = [];

const PLACE_PRIORITY = ['outage', 'news', 'quake', 'eonet'];
function placeOf(a) {
  for (const t of PLACE_PRIORITY) {
    const s = a.signals.find((x) => x.type === t);
    if (s)
      return s.label
        .replace(/^\d+ notizie critiche · /, '')
        .replace(/^outage /, '')
        .slice(0, 48);
  }
  return fmtCoord(a.lat, a.lon).replace(/\.\d+°/g, '°');
}

// The engine (and h3-js with it) is loaded on first use to keep the entry chunk small.
let engine = null;
export async function recompute() {
  engine ||= Promise.all([import('../core/signals.js'), import('../lib/fusion.js')]);
  const [{ collectSignals }, { computeFusion }] = await engine;
  const at = store.get().timeline?.t;
  const now = at ?? Date.now();
  const list = computeFusion(collectSignals(now, { replay: at != null }), now).map((a) => ({ ...a, place: placeOf(a) }));
  const sig = (x) => x.map((a) => `${a.id}:${a.score}`).join('|');
  const changed = sig(list) !== sig(alerts);
  alerts = list;
  if (changed) {
    store.set({ fusion: list });
    requestDeck();
  }
  const top = list[0];
  setStats('fusion', { total: list.length, top: top?.score || 0 });
  const replayNote = at != null ? ' · ARCHIVIO (solo FIRMS, GPS, sismi)' : '';
  setLayerStatus('fusion', at != null ? 'stale' : 'live', (list.length ? `${list.length} ALLERTE · MAX ${top.score} (${top.place})` : 'NESSUNA CONVERGENZA') + replayNote);
}
const schedule = () => {
  clearTimeout(timer);
  timer = setTimeout(() => recompute().catch((e) => setLayerStatus('fusion', 'error', `ERRORE MOTORE: ${e.message}`)), 1200); // debounce bursts of stats/news updates
};

export const fusionTools = { alerts: () => alerts, recompute };

export function openFusionDossier(a) {
  openDossier({
    id: a.id,
    coords: [a.lon, a.lat],
    keepView: false,
    build: () => ({
      title: `FUSION // ${a.place}`,
      badge: `${a.score}`,
      rows: [
        ['SEVERITÀ', a.severity, a.score >= 70 ? '#ff4a5e' : a.score >= 50 ? '#ff8a1a' : '#ffb020'],
        ['FONTI INDIPENDENTI', `${a.groups}`],
        ['SEGNALI', `${a.signals.length}`],
        ['CELLA H3 (RES 3)', a.cell]
      ],
      body: html`<div class="why-hdr">PERCHÉ QUESTA ALLERTA</div>${a.explain.map((l) => html`<div class="why-line">• ${l}</div>`)}<div class="why-hdr">SEGNALI</div>${a.signals
        .slice(0, 12)
        .map((s) =>
          safeUrl(s.url)
            ? html`<a href="${safeUrl(s.url)}" target="_blank" rel="noopener noreferrer">[${s.type.toUpperCase()}] ${s.label}</a>`
            : html`<div class="why-line">[${s.type.toUpperCase()}] ${s.label}</div>`
        )}`,
      actions: [
        { id: 'brief', label: 'BRIEFING AI' },
        { id: 'ask', label: 'CHIEDI ALL’AI' }
      ]
    }),
    onAction: (a2) => {
      if (a2 === 'brief') areaBriefing(a.lat, a.lon, 300, a.place);
      if (a2 === 'ask')
        askAi(
          `Perché potrebbe esserci un'allerta di convergenza (punteggio ${a.score}) vicino a ${a.place}? Segnali: ${a.signals
            .slice(0, 6)
            .map((s) => s.label)
            .join('; ')}`
        );
    }
  });
}

export default {
  id: 'fusion',
  label: 'FUSION ALERTS',
  icon: '◎',
  color: 'var(--crit)',
  group: 'intel',
  defaultVisible: true,
  legend: [
    ['#ff4a5e', 'CRITICA ≥70'],
    ['#ff8a1a', 'ALTA ≥50'],
    ['#ffb020', 'MEDIA ≥30']
  ],

  init() {
    if (inited) return;
    inited = true;
    registerDeck('fusion', { animated: true, visible: false, build: (f) => lazyViz('fusionViz')({ alerts }, f) });
    registerInteractive('fusion-rings', { click: (f) => openFusionDossier(alerts.find((a) => a.id === f.id) || f) });
    // Recompute when any input changes (debounced) and at least once a minute (recency decay, moving aircraft).
    store.subscribe((_s, patch) => (patch.stats || patch.news || patch.timeline) && schedule());
    every('fusion-recompute', () => recompute().catch(() => {}), 60_000, { deferWhileMoving: true });
    setLayerStatus('fusion', 'loading', 'IN ATTESA DEI DATI…');
    schedule();
  },
  onStyleReload() {},
  setVisible: (_c, v) => setDeckVisible('fusion', v),
  getStats: () => store.get().stats.fusion
};
