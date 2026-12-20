// Offline awareness: the service worker answers /api from its cache when the network fails and tells the page.
// Here that becomes a visible banner with the age of the cached data, and a flag layers use for their status.
import { store, reapplyLayerStatuses } from './store.js';
import { ageLabel, hhmm } from '../lib/format.js';
import { every, cancel } from './scheduler.js';

let banner = null;

export const isOffline = () => !!store.get().offline;

function render() {
  const o = store.get().offline;
  const tag = document.querySelector('.brand .sys-tag');
  if (tag && !store.get().timeline?.t) tag.textContent = o ? 'OFFLINE' : 'LIVE';
  if (!banner) return;
  banner.hidden = !o;
  if (!o) return;
  const age = o.cachedAt ? ageLabel(Date.now() - o.cachedAt) : null;
  banner.textContent = o.cachedAt
    ? `OFFLINE · DATI IN CACHE DEL ${hhmm(o.cachedAt)} (${age} FA): NON AGGIORNATI`
    : 'OFFLINE · RETE NON RAGGIUNGIBILE: I DATI MOSTRATI POSSONO ESSERE VECCHI';
}

function goOffline(cachedAt = null) {
  const cur = store.get().offline;
  // keep the OLDEST cached instant seen: the banner must not understate how stale the screen is
  const at = cur?.cachedAt && cachedAt ? Math.min(cur.cachedAt, cachedAt) : cur?.cachedAt || cachedAt || null;
  if (cur && cur.cachedAt === at) return;
  store.set({ offline: { since: cur?.since || Date.now(), cachedAt: at } });
  every('offline-banner', render, 30000);
}

function goOnline() {
  if (!store.get().offline) return;
  store.set({ offline: null });
  cancel('offline-banner');
}

export function initOffline() {
  banner = document.createElement('div');
  banner.id = 'offline-banner';
  banner.setAttribute('role', 'status');
  banner.hidden = true;
  document.body.append(banner);
  store.subscribe((_s, p) => {
    if (p.offline === undefined) return;
    render();
    reapplyLayerStatuses();
  });
  addEventListener('offline', () => goOffline());
  addEventListener('online', goOnline);
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if (e.data?.type === 'aegis-stale') goOffline(Number(e.data.cachedAt) || null);
    else if (e.data?.type === 'aegis-fresh' && navigator.onLine !== false) goOnline();
  });
  navigator.serviceWorker?.startMessages?.(); // deliver messages queued before this listener existed
  if (navigator.onLine === false) goOffline();
}
