// Feed health popover: which layers are failing, what it means, and a retry for each. textContent only.
import { store } from '../core/store.js';
import * as registry from '../core/layerRegistry.js';
import { trigger } from '../core/scheduler.js';

const $ = (id) => document.getElementById(id);
const WORD = { live: 'attivo', loading: 'in aggiornamento', stale: 'dati vecchi', error: 'non disponibile', idle: 'in attesa' };

function render() {
  const box = $('feed-status');
  const s = store.get();
  const rows = registry
    .all()
    .filter((l) => !l.hidden && l.group !== 'mode' && registry.isVisible(l.id))
    .map((l) => ({ l, st: s.layerStatus[l.id] }));
  const bad = rows.filter((r) => r.st?.state === 'error' || r.st?.state === 'stale');
  box.replaceChildren();
  const sum = document.createElement('p');
  sum.className = 'feed-sum';
  sum.textContent = bad.length
    ? `${bad.length} feed su ${rows.length} con problemi. I layer in errore non mostrano dati: mappa vuota non significa mondo tranquillo.`
    : `Tutti i ${rows.length} feed attivi rispondono.`;
  box.append(sum);
  for (const { l, st } of [...bad, ...rows.filter((r) => !bad.includes(r))]) {
    const state = st?.state || 'idle';
    const row = document.createElement('div');
    row.className = 'feed-row';
    row.dataset.state = state;
    const dot = document.createElement('i');
    const txt = document.createElement('span');
    const b = document.createElement('b');
    b.textContent = `${l.label} · ${WORD[state] || state}`;
    const small = document.createElement('small');
    small.textContent = st?.text || '';
    txt.append(b, small);
    row.append(dot, txt);
    if (state === 'error' || state === 'stale') {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'btn-tac btn-sm';
      retry.textContent = 'Riprova';
      retry.addEventListener('click', async () => {
        retry.disabled = true;
        await trigger(`layer:${l.id}`);
        retry.disabled = false;
      });
      row.append(retry);
    }
    box.append(row);
  }
}

export function initFeedStatus() {
  const tag = $('sys-tag');
  const box = $('feed-status');
  const set = (open) => {
    if (open) render();
    box.hidden = !open;
    tag.setAttribute('aria-expanded', String(open));
  };
  tag.addEventListener('click', () => set(box.hidden));
  document.addEventListener('pointerdown', (e) => !box.hidden && !e.target.closest('#feed-status, #sys-tag') && set(false));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !box.hidden && (set(false), tag.focus()));
  store.subscribe((_s, patch) => (patch.layerStatus || patch.layerVisible) && !box.hidden && render());
}
