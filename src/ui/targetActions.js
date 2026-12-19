// Shared dossier actions: share a view link, hand a question to the AI analyst.
import { ctx } from '../core/ctx.js';
import { setOpen } from './panels.js';

export async function shareView(label, coords) {
  const z = ctx.map.getZoom().toFixed(2);
  const url = `${location.origin}${location.pathname}#c=${coords[0].toFixed(4)},${coords[1].toFixed(4)},${z}`;
  try {
    await navigator.clipboard.writeText(url);
    ctx.log(`LINK COPIATO: ${label}`);
  } catch {
    ctx.log(url, 'warn');
  }
}

export function askAi(question) {
  setOpen('intel-panel', true);
  const input = document.getElementById('ai-question');
  input.value = question.slice(0, 500);
  input.focus();
}
