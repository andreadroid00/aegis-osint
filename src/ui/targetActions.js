// Shared dossier actions: share a view link, hand a question to the AI analyst.
import { copyViewLink } from '../core/urlState.js';
import { setOpen } from './panels.js';

// Copies a link to the whole current scene (view, layers, timeline instant, open target); `coords` is kept for callers.
export const shareView = (label) => copyViewLink(label);

export function askAi(question) {
  setOpen('intel-panel', true);
  const input = document.getElementById('ai-question');
  input.value = question.slice(0, 500);
  input.focus();
}
