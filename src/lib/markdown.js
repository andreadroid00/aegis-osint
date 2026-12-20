import { escapeHtml } from './escape.js';

/** Minimal markdown subset for AI output. Escapes first, so model output can never inject markup. */
export function formatAiMarkdown(text) {
  return escapeHtml(text)
    .replace(/^###\s*(.+)$/gm, '<div class="ai-h3">$1</div>')
    .replace(/^[*-]\s+(.+)$/gm, '• $1')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/\n/g, '<br>');
}
