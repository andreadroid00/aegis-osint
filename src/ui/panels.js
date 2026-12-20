// Floating panels: draggable, collapsible, closable; layout remembered in localStorage.
// On phones (<= 768px) the same panels behave as bottom sheets (one open at a time, no dragging).
const KEY = 'aegis_panels_v2';
const mobileMq = matchMedia('(max-width: 768px)');
export const isMobile = () => mobileMq.matches;

const panels = new Map(); // id -> element
let saved = {};
const listeners = new Set();

const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    /* private mode */
  }
};

export const isOpen = (id) => !!panels.get(id) && !panels.get(id).hidden;
export const onPanelChange = (fn) => listeners.add(fn);

function syncChrome() {
  document.querySelectorAll('[data-panel-toggle]').forEach((b) => b.classList.toggle('on', isOpen(b.dataset.panelToggle)));
  document.body.classList.toggle('has-intel', !isMobile() && isOpen('intel-panel'));
  listeners.forEach((fn) => fn());
}

export function setOpen(id, open, { remember = true } = {}) {
  const el = panels.get(id);
  if (!el) return;
  if (open && isMobile()) {
    for (const [other, o] of panels) if (other !== id) o.hidden = true; // one sheet at a time
    const fly = document.getElementById('sidebar');
    if (fly) fly.hidden = true;
  }
  el.hidden = !open;
  if (remember) {
    saved[id] = { ...saved[id], open };
    persist();
  }
  syncChrome();
}
export const togglePanel = (id) => setOpen(id, !isOpen(id));
/** Mobile: one bottom sheet at a time (also used by the layer sheet, which is not a managed panel). */
export const closeAllPanels = () => panels.forEach((_el, id) => isOpen(id) && setOpen(id, false, { remember: false }));

function setCollapsed(el, v) {
  el.classList.toggle('collapsed', v);
  saved[el.dataset.panel] = { ...saved[el.dataset.panel], collapsed: v };
  persist();
}

function clampToViewport(el) {
  if (isMobile() || !el.style.left) return;
  // read the placement from the style: a hidden panel has an empty bounding box (it used to snap to 8,8)
  const x = Math.min(Math.max(8, parseFloat(el.style.left) || 8), Math.max(8, innerWidth - 80));
  const y = Math.min(Math.max(8, parseFloat(el.style.top) || 8), Math.max(8, innerHeight - 56));
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
}

function applyPlacement(el, p) {
  if (!p || p.x == null || isMobile()) return;
  el.style.left = `${p.x}px`;
  el.style.top = `${p.y}px`;
  el.style.right = 'auto';
  el.style.bottom = 'auto';
  if (p.h) el.style.height = `${p.h}px`;
  clampToViewport(el);
}

function enableDrag(el) {
  const hdr = el.querySelector('.panel-hdr');
  hdr.addEventListener('pointerdown', (e) => {
    if (isMobile() || e.button !== 0 || e.target.closest('button, input, select, a')) return;
    if (el.classList.contains('expanded-right')) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    // Switch to explicit left/top (keeping the current size) the first time the panel is moved.
    el.style.left = `${r.left}px`;
    el.style.top = `${r.top}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    if (!el.classList.contains('collapsed')) el.style.height = `${r.height}px`;
    el.classList.add('dragging');
    hdr.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const x = Math.min(Math.max(8, ev.clientX - dx), innerWidth - 80);
      const y = Math.min(Math.max(8, ev.clientY - dy), innerHeight - 56);
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    };
    const up = () => {
      hdr.removeEventListener('pointermove', move);
      hdr.removeEventListener('pointerup', up);
      hdr.removeEventListener('pointercancel', up);
      el.classList.remove('dragging');
      const b = el.getBoundingClientRect();
      saved[el.dataset.panel] = {
        ...saved[el.dataset.panel],
        x: Math.round(b.left),
        y: Math.round(b.top),
        h: el.classList.contains('collapsed') ? saved[el.dataset.panel]?.h : Math.round(b.height)
      };
      persist();
    };
    hdr.addEventListener('pointermove', move);
    hdr.addEventListener('pointerup', up);
    hdr.addEventListener('pointercancel', up);
  });
}

export function resetLayout() {
  saved = {};
  persist();
  for (const el of panels.values()) {
    el.style.left = el.style.top = el.style.right = el.style.bottom = el.style.height = '';
    el.classList.remove('collapsed');
  }
  setOpen('intel-panel', innerWidth >= 1400 && !isMobile(), { remember: false });
  setOpen('terminal', false, { remember: false });
}

export function initPanels() {
  saved = read();
  for (const el of document.querySelectorAll('.panel[data-panel]')) {
    const id = el.dataset.panel;
    panels.set(id, el);
    applyPlacement(el, saved[id]);
    if (saved[id]?.collapsed) el.classList.add('collapsed');
    el.querySelector('[data-collapse]')?.addEventListener('click', () => setCollapsed(el, !el.classList.contains('collapsed')));
    el.querySelector('[data-close]')?.addEventListener('click', () => setOpen(id, false));
    el.querySelector('.panel-hdr').addEventListener('dblclick', (e) => !e.target.closest('button') && setCollapsed(el, !el.classList.contains('collapsed')));
    enableDrag(el);
  }
  // defaults on first visit: layers always, intel only where there is room, log off
  const def = { 'intel-panel': innerWidth >= 1400 && !isMobile(), terminal: false };
  for (const id of panels.keys()) setOpen(id, saved[id]?.open ?? def[id], { remember: false });

  document.querySelectorAll('[data-panel-toggle]').forEach((b) => b.addEventListener('click', () => togglePanel(b.dataset.panelToggle)));
  mobileMq.addEventListener('change', () => {
    for (const el of panels.values()) clampToViewport(el);
    syncChrome();
  });
  addEventListener('resize', () => panels.forEach(clampToViewport));
  syncChrome();
}
