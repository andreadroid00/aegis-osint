import { ctx } from '../core/ctx.js';
import { store } from '../core/store.js';
import { formatAiMarkdown } from '../lib/markdown.js';
import { formatRelativeTime } from '../lib/format.js';
import { buildBriefingMarkdown, exportFilename } from '../lib/exportDoc.js';
import { fmtCoord } from '../lib/format.js';

const $ = (id) => document.getElementById(id);
let busy = false;
let lastMarkdown = '';
let lastMeta = {}; // provenance of the text on screen: { mode, model, generatedAt }

function msg(text, color) {
  const s = document.createElement('span');
  s.style.color = color;
  s.textContent = text;
  $('ai-output').replaceChildren(s);
}

export function showAiMarkdown(text) {
  lastMarkdown = text;
  $('ai-output').innerHTML = formatAiMarkdown(text);
}
export function showAiHtml(trusted) {
  $('ai-output').innerHTML = String(trusted);
}
export const getAiMarkdown = () => lastMarkdown || $('ai-output').innerText;

async function call(url, opts, { label, color = 'var(--cyan)', badge }) {
  if (busy) return null;
  busy = true;
  msg(label, color);
  if (badge) $('ai-recap-age').textContent = badge;
  try {
    const res = await fetch(url, opts);
    const json = await res.json();
    if (!json.ok) {
      const retry = res.headers.get('Retry-After');
      msg(json.message || json.error || 'Errore AI' + (retry ? ` (riprova tra ${retry}s)` : ''), 'var(--amber)');
      $('ai-recap-age').textContent = json.error === 'MISSING_GEMINI_KEY' ? 'SETUP REQ' : 'ERROR';
      return null;
    }
    showAiMarkdown(json.data.reply);
    lastMeta = { mode: json.data.mode, model: json.data.model, generatedAt: json.data.generatedAt };
    return json.data;
  } catch {
    msg('Connessione AI non disponibile.', 'var(--red)');
    $('ai-recap-age').textContent = 'ERROR';
    return null;
  } finally {
    busy = false;
  }
}

/** Download the briefing on screen as a Markdown file (text unchanged, with provenance header). */
export function exportAiMarkdown() {
  const text = getAiMarkdown();
  if (!text?.trim()) return ctx.toast?.('Nessun briefing da esportare: generane uno prima');
  const c = ctx.map?.getCenter();
  const md = buildBriefingMarkdown({ markdown: text, ...lastMeta, instant: Date.now(), view: c ? fmtCoord(c.lat, c.lng) : '' });
  const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFilename('md', Date.now(), 'briefing');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  ctx.log(`BRIEFING ESPORTATO: ${a.download}`);
}

export async function generateRecap(manual = true) {
  const d = await call('/api/intel-ai?mode=recap', undefined, { label: 'ELABORAZIONE BRIEFING AI IN CORSO...', badge: 'ANALYZING...' });
  if (!d) return;
  $('ai-recap-age').textContent = 'UPD ORA';
  try {
    localStorage.setItem('aegis_ai_recap', JSON.stringify({ reply: d.reply, ts: d.generatedAt || Date.now(), model: d.model }));
  } catch {
    /* quota */
  }
  if (manual) ctx.log(`AI INTEL RECAP GENERATO (${d.model || 'GEMINI'})`);
}

async function infoWar() {
  const d = await call('/api/intel-ai?mode=infowar', undefined, { label: 'ANALISI DIVERGENZA NARRATIVA (INFO-WAR) IN CORSO...', color: 'var(--magenta)', badge: 'INFO-WAR' });
  if (d) ctx.log('INFO-WAR NARRATIVE ANALYSIS READY');
}

async function ask() {
  const input = $('ai-question');
  const question = input.value.trim();
  if (question.length < 3) return;
  const d = await call(
    '/api/intel-ai',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'ask', question }) },
    { label: 'ANALISI DOMANDA IN CORSO...' }
  );
  if (d) {
    input.value = '';
    ctx.log('AI INTEL Q&A COMPLETATA');
  }
}

export async function runCascade(simContext) {
  return call(
    '/api/intel-ai',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'cascade', simContext }) },
    { label: 'Elaborazione scenario strategico AI in corso...', badge: 'WHAT-IF' }
  );
}

export async function runAreaBrief(areaContext) {
  return call(
    '/api/intel-ai',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mode: 'area', areaContext }) },
    { label: 'BRIEFING DI AREA IN CORSO...', color: 'var(--accent)', badge: 'AREA' }
  );
}

function maybeAutoRecap() {
  const hours = Number($('ai-auto-interval').value || 0);
  if (!hours || busy || !store.get().news.items.length) return;
  try {
    const saved = JSON.parse(localStorage.getItem('aegis_ai_recap') || 'null');
    if (Date.now() - (saved?.ts || 0) >= hours * 3600_000) generateRecap(false);
  } catch {
    /* ignore */
  }
}

export function initAiPanel() {
  try {
    const saved = JSON.parse(localStorage.getItem('aegis_ai_recap') || 'null');
    const interval = localStorage.getItem('aegis_ai_interval');
    if (interval) $('ai-auto-interval').value = interval;
    if (saved?.reply) {
      showAiMarkdown(saved.reply);
      lastMeta = { mode: 'recap', model: saved.model, generatedAt: saved.ts };
      if (saved.ts) $('ai-recap-age').textContent = `UPD ${formatRelativeTime(saved.ts).toUpperCase()}`;
    }
  } catch {
    /* ignore */
  }
  $('btn-ai-recap').addEventListener('click', () => generateRecap(true));
  $('btn-ai-infowar').addEventListener('click', infoWar);
  $('btn-ai-ask').addEventListener('click', ask);
  $('ai-question').addEventListener('keydown', (e) => e.key === 'Enter' && ask());
  $('btn-ai-md').addEventListener('click', exportAiMarkdown);
  $('btn-ai-copy').addEventListener('click', () =>
    navigator.clipboard
      ?.writeText($('ai-output').innerText)
      .then(() => ctx.log('AI BRIEFING COPIATO NEGLI APPUNTI'))
      .catch(() => {})
  );
  $('ai-auto-interval').addEventListener('change', (e) => {
    try {
      localStorage.setItem('aegis_ai_interval', e.target.value);
    } catch {
      /* ignore */
    }
    maybeAutoRecap();
  });
  let prev = 0;
  store.subscribe((s) => {
    if (!prev && s.news.items.length) maybeAutoRecap();
    prev = s.news.items.length;
  });
}
